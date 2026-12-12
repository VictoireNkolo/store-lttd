// Public port of the catalog for the campaigns module: what a campaign scope is matched against and
// what the displayed price starts from. The campaigns module never reads the catalog tables.
export type PricingFactsRequest = { productId: string; variantId?: string | null };

export type PricingFacts = {
  productId: string;
  variantId: string | null;
  basePrice: number;
  // Variant price when set (docs/commun/02 §1), otherwise null.
  variantPrice: number | null;
  // The categories of the product and their parents.
  categoryIds: string[];
  brandId: string;
  seriesId: string | null;
};

export type CatalogSelectionScope = "all" | "categories" | "brands" | "series" | "products" | "variants";

export type CatalogSelection = { scope: CatalogSelectionScope; targetIds: readonly string[]; excludedProductIds: readonly string[] };

export type ProductCard = {
  id: string;
  ref: string;
  slug: string;
  name: string;
  basePrice: number;
  // First image of the first color (docs/back-office/05 §6).
  mainMediaId: string | null;
};

export interface CatalogPricingFacts {
  // Unknown products, and variants of another product, are left out.
  factsFor(requests: readonly PricingFactsRequest[]): Promise<PricingFacts[]>;
  // Published products (status, publication date, not deleted) that a selection covers.
  publishedProductIdsIn(selection: CatalogSelection): Promise<string[]>;
  // Cards of published products, in the order of the identifiers.
  productCards(productIds: readonly string[]): Promise<ProductCard[]>;
}
