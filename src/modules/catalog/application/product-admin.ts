import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { MediaReader } from "@/modules/media/ports/media-reader";
import type { SlugRedirects } from "@/modules/seo/ports/slug-redirects";
import { DomainError } from "@/shared/kernel/errors";
import { assertUsableMedia, type ReferencedMediaKind } from "@/shared/kernel/media-references";
import { sanitizeRichDoc } from "@/shared/kernel/rich-text";
import type { CatalogLookup, ProductRepository } from "../ports/product-repository";
import {
  CatalogItemNotFound,
  ProductNotPublishable,
  ReferenceAlreadyTaken,
  SeriesOfAnotherBrand,
  SlugAlreadyTaken,
  TooManyImages,
} from "./catalog-errors";
import { assertAssignments } from "./category-rules";
import type { ProductDraft, ProductStatus } from "./product";
import { checkPublication } from "./publication-check";
import { generateMissingVariants } from "./variants";

export class InvalidStock extends DomainError {
  constructor() {
    super("INVALID_STOCK", "Stock must be a non-negative integer.");
  }
}

export const MAX_LOW_STOCK_THRESHOLD = 1000;

export class InvalidLowStockThreshold extends DomainError {
  constructor() {
    super("INVALID_LOW_STOCK_THRESHOLD", `The low-stock threshold is a whole number from 0 to ${MAX_LOW_STOCK_THRESHOLD}.`);
  }
}

type Dependencies = { products: ProductRepository; lookup: CatalogLookup; auditLog: AuditLog };

type Actor = { userId: string };

// Product photos and share images are raster images, never an SVG or a PDF (BO-07 §5).
const PHOTO: readonly ReferencedMediaKind[] = ["image"];

export class SaveProduct {
  constructor(private readonly deps: Dependencies & { slugRedirects: SlugRedirects; media: MediaReader }) {}

  async execute(input: { actor: Actor; productId: string | null; draft: ProductDraft }): Promise<{ productId: string }> {
    const { products, lookup, auditLog } = this.deps;
    const { productId } = input;
    const threshold = input.draft.lowStockThreshold;
    if (threshold !== null && (!Number.isInteger(threshold) || threshold < 0 || threshold > MAX_LOW_STOCK_THRESHOLD)) throw new InvalidLowStockThreshold();
    // Whatever the editor sent, only the allow-listed nodes, marks and links are stored.
    const draft: ProductDraft = { ...input.draft, description: sanitizeRichDoc(input.draft.description) };
    const before = productId ? await products.findDraft(productId) : null;
    if (productId && !before) throw new CatalogItemNotFound("Product");

    if (await products.refTaken(draft.ref, productId ?? undefined)) throw new ReferenceAlreadyTaken(draft.ref);
    if (await products.slugTaken(draft.slug, productId ?? undefined)) throw new SlugAlreadyTaken(draft.slug);
    if (draft.seriesId && (await lookup.seriesBrand(draft.seriesId)) !== draft.brandId) throw new SeriesOfAnotherBrand();
    assertAssignments(await lookup.categoriesByIds(draft.categoryIds), await lookup.categoryTypes());
    if (draft.seoImageId) await this.assertUsableShareImage(draft.seoImageId);

    const id = productId ?? (await products.create(draft, input.actor.userId));
    if (productId) await products.update(productId, draft, input.actor.userId);
    // A new product frees its address from older redirects; a renamed one redirects its old address (BO-07.7).
    if (!before || before.slug !== draft.slug) {
      await this.deps.slugRedirects.slugChanged(before ? { kind: "product", slug: before.slug } : null, { kind: "product", slug: draft.slug });
    }

    await auditLog.record({
      userId: input.actor.userId,
      action: productId ? "product.updated" : "product.created",
      module: "products",
      entityType: "Product",
      entityId: id,
      before: before ? { ...before } : undefined,
      after: { ...draft },
    });
    return { productId: id };
  }

  // The share image must exist, have its alternative text and be a photo (BO-07 §5, §6).
  private async assertUsableShareImage(mediaId: string): Promise<void> {
    await assertUsableMedia(this.deps.media, [mediaId], { kinds: PHOTO });
  }
}

export class ChangeProductStatus {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { actor: Actor; productId: string; status: ProductStatus }): Promise<void> {
    const { products, lookup, auditLog } = this.deps;
    const product = await products.findForPublication(input.productId);
    if (!product) throw new CatalogItemNotFound("Product");

    // The publication check runs on the server for every publication, whatever the screen (BO-05.4).
    if (input.status === "published") {
      const requiredTypes = (await lookup.categoryTypes()).filter((type) => type.required);
      const issues = checkPublication(product, requiredTypes);
      if (issues.length > 0) throw new ProductNotPublishable(issues);
    }

    await products.setStatus(input.productId, input.status, input.actor.userId);
    await auditLog.record({
      userId: input.actor.userId,
      action: `product.${input.status}`,
      module: "products",
      entityType: "Product",
      entityId: input.productId,
      before: { status: product.status },
      after: { status: input.status },
    });
  }
}

export class UpdateVariantStock {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { actor: Actor; productId: string; variantId: string; stock: number; enabled: boolean }): Promise<void> {
    if (!Number.isInteger(input.stock) || input.stock < 0) throw new InvalidStock();
    const variant = (await this.deps.products.findVariants(input.productId)).find((candidate) => candidate.id === input.variantId);
    if (!variant) throw new CatalogItemNotFound("Variant");
    if (variant.stock === input.stock && variant.enabled === input.enabled) return;

    await this.deps.products.updateVariant(input.variantId, { stock: input.stock, enabled: input.enabled });
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "variant.stock_updated",
      module: "stock",
      entityType: "Variant",
      entityId: input.variantId,
      before: { sku: variant.sku, stock: variant.stock, enabled: variant.enabled },
      after: { sku: variant.sku, stock: input.stock, enabled: input.enabled },
    });
  }
}

export const MAX_IMAGES_PER_COLOR = 12;

export class SetProductColorMedia {
  constructor(private readonly deps: Pick<Dependencies, "products" | "auditLog"> & { media: MediaReader }) {}

  // Replaces the ordered images of one color; the media must exist and have their alternative text.
  async execute(input: { actor: Actor; productId: string; colorId: string; mediaIds: string[] }): Promise<void> {
    const { products, media, auditLog } = this.deps;
    const mediaIds = [...new Set(input.mediaIds)];
    if (mediaIds.length > MAX_IMAGES_PER_COLOR) throw new TooManyImages(MAX_IMAGES_PER_COLOR);

    if (!(await products.findDraft(input.productId))) throw new CatalogItemNotFound("Product");
    const current = (await products.findColorMedia(input.productId)).find((color) => color.colorId === input.colorId);
    if (!current) throw new CatalogItemNotFound("Color");

    await assertUsableMedia(media, mediaIds, { kinds: PHOTO });

    await products.setColorMedia(input.productId, input.colorId, mediaIds);
    await auditLog.record({
      userId: input.actor.userId,
      action: "product.media_updated",
      module: "products",
      entityType: "Product",
      entityId: input.productId,
      before: { colorId: input.colorId, mediaIds: current.mediaIds },
      after: { colorId: input.colorId, mediaIds },
    });
  }
}

export class GenerateProductVariants {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { actor: Actor; productId: string; colorIds: string[] }): Promise<{ created: number }> {
    const { products, lookup, auditLog } = this.deps;
    const product = await products.findDraft(input.productId);
    if (!product) throw new CatalogItemNotFound("Product");
    const sizes = await lookup.sizesOfChart(product.sizeChartId);
    if (!sizes) throw new CatalogItemNotFound("SizeChart");

    const colors = await lookup.colorsByIds(input.colorIds);
    const existing = await products.findVariants(input.productId);
    const missing = generateMissingVariants({ ref: product.ref, colors, sizes, existing });

    await products.setColors(input.productId, colors.map((color) => color.id));
    if (missing.length > 0) await products.addVariants(input.productId, missing);
    await auditLog.record({
      userId: input.actor.userId,
      action: "product.variants_generated",
      module: "products",
      entityType: "Product",
      entityId: input.productId,
      after: { colors: colors.map((color) => color.code), created: missing.length },
    });
    return { created: missing.length };
  }
}
