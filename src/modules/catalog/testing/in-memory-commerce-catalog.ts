import type { OrderableVariant, OrderCatalog, StockLedger, StockMove, StockShortage } from "../ports/orderable-variants";
import type { CatalogPricingFacts, CatalogSelection, PricingFacts, PricingFactsRequest, ProductCard } from "../ports/pricing-facts";
import type { CatalogItemKind, SelectableCatalogItems, SelectableProduct, SelectableVariant } from "../ports/selectable-items";

export type FakeProduct = {
  id: string;
  ref: string;
  slug: string;
  name: string;
  basePrice: number;
  brandId: string;
  brandName: string;
  seriesId: string | null;
  categoryIds: string[];
  published: boolean;
  available: boolean;
  mainMediaId: string | null;
};

export type FakeVariant = { id: string; productId: string; colorName: string; size: string; stock: number; price: number | null; enabled: boolean };

export function aFakeProduct(overrides: Partial<FakeProduct> = {}): FakeProduct {
  return {
    id: "p1",
    ref: "LTDD-TS-010",
    slug: "t-shirt-bandeau",
    name: "T-shirt Bandeau",
    basePrice: 10_000,
    brandId: "ltdd",
    brandName: "LTDD",
    seriesId: "bandeau",
    categoryIds: ["cat-men"],
    published: true,
    available: true,
    mainMediaId: "media-1",
    ...overrides,
  };
}

export function aFakeVariant(overrides: Partial<FakeVariant> = {}): FakeVariant {
  return { id: "v1", productId: "p1", colorName: "Noir", size: "L", stock: 5, price: null, enabled: true, ...overrides };
}

// In-memory catalog for the unit tests of campaigns and orders: one shared store behind the public ports.
export class InMemoryCommerceCatalog implements CatalogPricingFacts, OrderCatalog, StockLedger, SelectableCatalogItems {
  readonly products = new Map<string, FakeProduct>();
  readonly variantsById = new Map<string, FakeVariant>();

  constructor(products: FakeProduct[] = [], variants: FakeVariant[] = []) {
    for (const product of products) this.products.set(product.id, product);
    for (const variant of variants) this.variantsById.set(variant.id, variant);
  }

  // Categories, brands and series exist when a product names them.
  async existingIds(kind: CatalogItemKind, ids: readonly string[]): Promise<string[]> {
    const products = [...this.products.values()];
    const known: Record<CatalogItemKind, string[]> = {
      products: products.map((product) => product.id),
      variants: [...this.variantsById.keys()],
      brands: products.map((product) => product.brandId),
      series: products.flatMap((product) => (product.seriesId ? [product.seriesId] : [])),
      categories: products.flatMap((product) => product.categoryIds),
    };
    return ids.filter((id) => known[kind].includes(id));
  }

  async selectableProducts(): Promise<SelectableProduct[]> {
    return [...this.products.values()].map((product) => ({ id: product.id, ref: product.ref, name: product.name }));
  }

  async selectableVariants(): Promise<SelectableVariant[]> {
    return [...this.variantsById.values()].map((variant) => ({ id: variant.id, productId: variant.productId, sku: variant.id, label: variant.colorName + " · " + variant.size }));
  }

  readonly heldVariantIds: string[] = [];

  async holdVariants(variantIds: readonly string[]): Promise<void> {
    this.heldVariantIds.push(...variantIds);
  }

  stockOf(variantId: string): number | undefined {
    return this.variantsById.get(variantId)?.stock;
  }

  async factsFor(requests: readonly PricingFactsRequest[]): Promise<PricingFacts[]> {
    return requests.flatMap((request) => {
      const product = this.products.get(request.productId);
      if (!product) return [];
      const variant = request.variantId ? this.variantsById.get(request.variantId) : undefined;
      if (request.variantId && variant?.productId !== product.id) return [];
      return [
        {
          productId: product.id,
          variantId: variant?.id ?? null,
          basePrice: product.basePrice,
          variantPrice: variant?.price ?? null,
          categoryIds: product.categoryIds,
          brandId: product.brandId,
          seriesId: product.seriesId,
        },
      ];
    });
  }

  async publishedProductIdsIn(selection: CatalogSelection): Promise<string[]> {
    const variantProducts = new Set([...this.variantsById.values()].filter((variant) => selection.targetIds.includes(variant.id)).map((variant) => variant.productId));
    return [...this.products.values()]
      .filter((product) => product.published && !selection.excludedProductIds.includes(product.id))
      .filter((product) => {
        switch (selection.scope) {
          case "all":
            return true;
          case "categories":
            return product.categoryIds.some((id) => selection.targetIds.includes(id));
          case "brands":
            return selection.targetIds.includes(product.brandId);
          case "series":
            return product.seriesId !== null && selection.targetIds.includes(product.seriesId);
          case "products":
            return selection.targetIds.includes(product.id);
          case "variants":
            return variantProducts.has(product.id);
        }
      })
      .map((product) => product.id);
  }

  async productCards(productIds: readonly string[]): Promise<ProductCard[]> {
    return productIds.flatMap((id) => {
      const product = this.products.get(id);
      if (!product?.published) return [];
      return [{ id: product.id, ref: product.ref, slug: product.slug, name: product.name, basePrice: product.basePrice, mainMediaId: product.mainMediaId }];
    });
  }

  async variants(variantIds: readonly string[]): Promise<OrderableVariant[]> {
    return variantIds.flatMap((id) => {
      const variant = this.variantsById.get(id);
      const product = variant ? this.products.get(variant.productId) : undefined;
      if (!variant || !product) return [];
      return [
        {
          variantId: variant.id,
          productId: product.id,
          productRef: product.ref,
          productSlug: product.slug,
          productName: product.name,
          brandName: product.brandName,
          colorName: variant.colorName,
          size: variant.size,
          stock: variant.stock,
          purchasable: product.published && product.available && variant.enabled,
          mainMediaId: product.mainMediaId,
        },
      ];
    });
  }

  async reserve(moves: readonly StockMove[]): Promise<StockShortage[]> {
    // All or nothing, like the real adapter whose transaction is rolled back by the caller.
    const shortages: StockShortage[] = moves.flatMap((move) => {
      const available = this.variantsById.get(move.variantId)?.stock ?? 0;
      return available < move.quantity ? [{ variantId: move.variantId, requested: move.quantity, available }] : [];
    });
    if (shortages.length > 0) return shortages;
    for (const move of moves) {
      const variant = this.variantsById.get(move.variantId);
      if (variant) variant.stock -= move.quantity;
    }
    return [];
  }

  async release(moves: readonly StockMove[]): Promise<void> {
    for (const move of moves) {
      const variant = this.variantsById.get(move.variantId);
      if (variant) variant.stock += move.quantity;
    }
  }
}
