import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { MediaNotUsable, assertUsableMedia, type MediaUsability } from "@/shared/kernel/media-references";
import { slugify } from "@/shared/kernel/slug";
import type { ProductRepository } from "../ports/product-repository";
import { CatalogItemNotFound } from "./catalog-errors";
import type { ProductDraft } from "./product";

type Actor = { userId: string };

type Dependencies = {
  products: ProductRepository;
  saveProduct: { execute(input: { actor: Actor; productId: string | null; draft: ProductDraft }): Promise<{ productId: string }> };
  generateVariants: { execute(input: { actor: Actor; productId: string; colorIds: string[] }): Promise<{ created: number }> };
  auditLog: AuditLog;
  media: MediaUsability;
};

// Attempts to find a free reference or address before giving up (an administrator who copies the same product
// fifty times has other problems).
const MAX_ATTEMPTS = 50;

// Copy of a product (BO-03.6): a draft named "<name> (copie)", with its own reference and address, the same
// classification, colors, images and variants (without stock: the copy is not on sale yet).
export class DuplicateProduct {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { actor: Actor; productId: string; copyWord: string }): Promise<{ productId: string }> {
    const { products, saveProduct, generateVariants, auditLog } = this.deps;;
    const source = await products.findDraft(input.productId);
    if (!source) throw new CatalogItemNotFound("Product");
    const shareImage = source.seoImageId ? (await this.usable([source.seoImageId]))[0] ?? null : null

    const copyRef = await this.firstFree((attempt) => `${source.ref}-${slugify(input.copyWord).toUpperCase()}${attempt}`, (ref) => products.refTaken(ref));
    const copySlug = await this.firstFree((attempt) => `${source.slug}-${slugify(input.copyWord)}${attempt}`, (slug) => products.slugTaken(slug));
    const draft: ProductDraft = { ...source, ref: copyRef, slug: copySlug, name: `${source.name} (${input.copyWord})`, publishAt: null, seoImageId: shareImage };

    const { productId } = await saveProduct.execute({ actor: input.actor, productId: null, draft });

    const colors = await products.findColorMedia(input.productId);
    if (colors.length > 0) {
      await generateVariants.execute({ actor: input.actor, productId, colorIds: colors.map((color) => color.colorId) });
      // The price of a variant follows it; the SKUs are those generated from the new reference, so they stay unique.
      const sourceVariants = await products.findVariants(input.productId);
      for (const variant of await products.findVariants(productId)) {
        const price = sourceVariants.find((candidate) => candidate.colorId === variant.colorId && candidate.size === variant.size)?.price ?? null;
        if (price !== null) await products.updateVariant(variant.id, { sku: variant.sku, price });
      }
      for (const color of colors) {
        const usable = await this.usable(color.mediaIds);
        if (usable.length > 0) await products.setColorMedia(productId, color.colorId, usable);
      }
    }

    await auditLog.record({
      userId: input.actor.userId,
      action: "product.duplicated",
      module: "products",
      entityType: "Product",
      entityId: productId,
      before: { sourceId: input.productId },
      after: { ref: copyRef, slug: copySlug },
    });
    return { productId };
  }

  // Images that still exist, have their alternative text and are photos: a media deleted or changed since the
  // original was saved is left out of the copy instead of making it fail.
  private async usable(ids: string[]): Promise<string[]> {
    const kept: string[] = [];
    for (const id of ids) {
      try {
        await assertUsableMedia(this.deps.media, [id], { kinds: ["image"] });
        kept.push(id);
      } catch (error) {
        if (!(error instanceof MediaNotUsable)) throw error;
      }
    }
    return kept;
  }

  private async firstFree(candidate: (attempt: string) => string, taken: (value: string) => Promise<boolean>): Promise<string> {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      const value = candidate(attempt === 1 ? "" : `-${attempt}`);
      if (!(await taken(value))) return value;
    }
    throw new CatalogItemNotFound("FreeIdentifier");
  }
}
