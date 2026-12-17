import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { CampaignCatalogReferences, CatalogReferencesCleanup } from "@/modules/campaigns/ports/catalog-references";
import type { MediaReader } from "@/modules/media/ports/media-reader";
import type { OrderedVariants } from "@/modules/orders/ports/ordered-variants";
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
import type { StockAlerts } from "./stock-alerts";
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
  constructor(private readonly deps: Dependencies & { stockAlerts: Pick<StockAlerts, "afterChange"> }) {}

  async execute(input: { actor: Actor; productId: string; variantId: string; stock: number; enabled: boolean }): Promise<void> {
    if (!Number.isInteger(input.stock) || input.stock < 0) throw new InvalidStock();
    await this.deps.products.lockVariant(input.variantId);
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
    await this.deps.stockAlerts.afterChange([{ variantId: input.variantId, stockBefore: variant.stock }]);
  }
}

const SKU_PATTERN = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;
export const MAX_SKU_LENGTH = 80;
export const MAX_VARIANT_PRICE = 100_000_000;

export class InvalidSku extends DomainError {
  constructor() {
    super("INVALID_SKU", "A SKU is made of capital letters, digits and single hyphens.");
  }
}

export class SkuAlreadyTaken extends DomainError {
  constructor(readonly sku: string) {
    super("SKU_ALREADY_TAKEN", `The SKU "${sku}" is already used.`);
  }
}

export class InvalidVariantPrice extends DomainError {
  constructor() {
    super("INVALID_VARIANT_PRICE", "A variant price is a positive whole number of FCFA.");
  }
}

export class VariantOrdered extends DomainError {
  constructor(readonly count: number) {
    super("VARIANT_ORDERED", `${count} order(s) reference this variant.`);
  }
}

async function variantOf(products: ProductRepository, productId: string, variantId: string) {
  const variant = (await products.findVariants(productId)).find((candidate) => candidate.id === variantId);
  if (!variant) throw new CatalogItemNotFound("Variant");
  return variant;
}

// SKU and specific price of a variant, in the panel of the grid (BO-05 §7). The price is a `products` right,
// never a `stock` one: the order manager only changes stock and status (BO-02 §2).
export class UpdateVariantDetails {
  constructor(private readonly deps: Pick<Dependencies, "products" | "auditLog">) {}

  async execute(input: { actor: Actor; productId: string; variantId: string; sku: string; price: number | null }): Promise<void> {
    const sku = input.sku.trim().toUpperCase();
    if (!SKU_PATTERN.test(sku) || sku.length > MAX_SKU_LENGTH) throw new InvalidSku();
    if (input.price !== null && (!Number.isInteger(input.price) || input.price <= 0 || input.price > MAX_VARIANT_PRICE)) throw new InvalidVariantPrice();
    const variant = await variantOf(this.deps.products, input.productId, input.variantId);
    if (variant.sku === sku && variant.price === input.price) return;
    if (await this.deps.products.skuTaken(sku, variant.id)) throw new SkuAlreadyTaken(sku);

    await this.deps.products.updateVariant(variant.id, { sku, price: input.price });
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "variant.updated",
      module: "products",
      entityType: "Variant",
      entityId: variant.id,
      before: { sku: variant.sku, price: variant.price },
      after: { sku, price: input.price },
    });
  }
}

// Deleting a combination (BO-05 §7) is refused while orders reference it: they keep their frozen lines, and a
// confirmation would have no stock to reserve. Disabling the variant hides it instead. A deleted variant also leaves
// the campaigns that targeted it or gave it a fixed price, in the same transaction.
export class DeleteProductVariant {
  constructor(private readonly deps: Pick<Dependencies, "products" | "auditLog"> & { orderedVariants: OrderedVariants; campaigns: CampaignCatalogReferences }) {}

  async execute(input: { actor: Actor; productId: string; variantId: string }): Promise<CatalogReferencesCleanup> {
    // Taken before counting: an order saved meanwhile holds the variant (StockLedger.holdVariants) and is then counted.
    await this.deps.products.lockVariant(input.variantId);
    const variant = await variantOf(this.deps.products, input.productId, input.variantId);
    const orders = await this.deps.orderedVariants.ordersReferencing(variant.id);
    if (orders > 0) throw new VariantOrdered(orders);

    await this.deps.products.deleteVariant(variant.id);
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "variant.deleted",
      module: "products",
      entityType: "Variant",
      entityId: variant.id,
      before: { productId: input.productId, sku: variant.sku, colorId: variant.colorId, size: variant.size, stock: variant.stock, price: variant.price },
    });
    return this.deps.campaigns.removeDeletedItems({ itemIds: [variant.id], actorId: input.actor.userId });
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
