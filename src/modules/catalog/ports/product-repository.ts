import type { ProductDraft, ProductForPublication, ProductStatus, StoredVariant } from "../application/product";
import type { NewVariant } from "../application/variants";

export interface ProductRepository {
  findForPublication(productId: string): Promise<ProductForPublication | null>;
  findDraft(productId: string): Promise<(ProductDraft & { id: string; status: ProductStatus }) | null>;
  refTaken(ref: string, exceptId?: string): Promise<boolean>;
  slugTaken(slug: string, exceptId?: string): Promise<boolean>;
  create(product: ProductDraft, actorId: string): Promise<string>;
  update(productId: string, product: ProductDraft, actorId: string): Promise<void>;
  setStatus(productId: string, status: ProductStatus, actorId: string): Promise<void>;
  findVariants(productId: string): Promise<StoredVariant[]>;
  updateVariant(variantId: string, changes: { stock: number; enabled: boolean } | { sku: string; price: number | null }): Promise<void>;
  // Any product, deleted ones included: the SKU is unique in the database.
  skuTaken(sku: string, exceptVariantId: string): Promise<boolean>;
  // Exclusive lock on the variant until the end of the transaction, taken before checking that no order uses it.
  lockVariant(variantId: string): Promise<void>;
  deleteVariant(variantId: string): Promise<void>;
  addVariants(productId: string, variants: NewVariant[]): Promise<void>;
  setColors(productId: string, colorIds: string[]): Promise<void>;
  // Ordered media of each color of the product; the first image of the first color is the main image.
  findColorMedia(productId: string): Promise<{ colorId: string; mediaIds: string[] }[]>;
  setColorMedia(productId: string, colorId: string, mediaIds: string[]): Promise<void>;
  // Hand-picked suggestions of the product modal, in order.
  findSuggestionIds(productId: string): Promise<string[]>;
  setSuggestions(productId: string, suggestedProductIds: string[]): Promise<void>;
  // Non-deleted products among `ids`; unknown or deleted ones are left out.
  publicationOf(ids: string[]): Promise<{ id: string; published: boolean }[]>;
}

export type CategoryTypeRule = { id: string; name: string; assignment: "single" | "multiple"; required: boolean };

export interface CatalogLookup {
  categoryTypes(): Promise<CategoryTypeRule[]>;
  categoriesByIds(ids: string[]): Promise<{ id: string; typeId: string }[]>;
  seriesBrand(seriesId: string): Promise<string | null>;
  sizesOfChart(sizeChartId: string): Promise<string[] | null>;
  colorsByIds(ids: string[]): Promise<{ id: string; code: string }[]>;
}
