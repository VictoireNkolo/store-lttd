import { EMPTY_RICH_DOC } from "@/shared/kernel/rich-text";
import type { ProductDraft, ProductStatus, StoredVariant } from "../application/product";
import type { NewVariant } from "../application/variants";
import type { CatalogLookup, CategoryTypeRule, ProductRepository } from "../ports/product-repository";
import type { StockLevels } from "../ports/stock-levels";

type StoredProduct = ProductDraft & {
  id: string;
  status: ProductStatus;
  imageCount: number;
  colorIds: string[];
  colorMedia: Record<string, string[]>;
  variants: StoredVariant[];
  suggestionIds: string[];
  deleted?: boolean;
};

export class InMemoryProductRepository implements ProductRepository {
  readonly products = new Map<string, StoredProduct>();
  private sequence = 0;

  constructor(private readonly lookup: InMemoryCatalogLookup) {}

  async findForPublication(productId: string) {
    const product = this.products.get(productId);
    if (!product) return null;
    const categories = await this.lookup.categoriesByIds(product.categoryIds);
    return {
      id: product.id,
      name: product.name,
      status: product.status,
      imageCount: product.imageCount,
      basePrice: product.basePrice,
      categoryTypeIds: [...new Set(categories.map((category) => category.typeId))],
      variants: product.variants,
    };
  }

  async findDraft(productId: string) {
    const product = this.products.get(productId);
    if (!product) return null;
    const { imageCount: _images, colorIds: _colors, colorMedia: _media, variants: _variants, suggestionIds: _suggestions, deleted: _deleted, ...draft } = product;
    return draft;
  }

  async refTaken(ref: string, exceptId?: string) {
    return [...this.products.values()].some((product) => product.ref === ref && product.id !== exceptId);
  }

  async slugTaken(slug: string, exceptId?: string) {
    return [...this.products.values()].some((product) => product.slug === slug && product.id !== exceptId);
  }

  async create(product: ProductDraft) {
    this.sequence += 1;
    const id = `product-${this.sequence}`;
    this.products.set(id, { ...product, id, status: "draft", imageCount: 0, colorIds: [], colorMedia: {}, variants: [], suggestionIds: [] });
    return id;
  }

  async update(productId: string, product: ProductDraft) {
    const current = this.products.get(productId);
    if (current) this.products.set(productId, { ...current, ...product });
  }

  async setStatus(productId: string, status: ProductStatus) {
    const current = this.products.get(productId);
    if (current) current.status = status;
  }

  async findVariants(productId: string) {
    return (this.products.get(productId)?.variants ?? []).map((variant) => ({ ...variant }));
  }

  async updateVariant(variantId: string, changes: { stock: number; enabled: boolean } | { sku: string; price: number | null }) {
    for (const product of this.products.values()) {
      const variant = product.variants.find((candidate) => candidate.id === variantId);
      if (variant) Object.assign(variant, changes);
    }
  }

  async skuTaken(sku: string, exceptVariantId: string) {
    return [...this.products.values()].some((product) => product.variants.some((variant) => variant.sku === sku && variant.id !== exceptVariantId));
  }

  readonly lockedVariantIds: string[] = [];

  async lockVariant(variantId: string) {
    this.lockedVariantIds.push(variantId);
  }

  async deleteVariant(variantId: string) {
    for (const product of this.products.values()) product.variants = product.variants.filter((variant) => variant.id !== variantId);
  }

  async addVariants(productId: string, variants: NewVariant[]) {
    const product = this.products.get(productId);
    if (!product) return;
    product.variants.push(...variants.map((variant) => ({ ...variant, id: `variant-${variant.sku}`, price: null })));
  }

  async setColors(productId: string, colorIds: string[]) {
    const product = this.products.get(productId);
    if (product) product.colorIds = colorIds;
  }

  async findColorMedia(productId: string) {
    const product = this.products.get(productId);
    return (product?.colorIds ?? []).map((colorId) => ({ colorId, mediaIds: product?.colorMedia[colorId] ?? [] }));
  }

  async setColorMedia(productId: string, colorId: string, mediaIds: string[]) {
    const product = this.products.get(productId);
    if (!product) return;
    product.colorMedia[colorId] = mediaIds;
    product.imageCount = Object.values(product.colorMedia).reduce((total, ids) => total + ids.length, 0);
  }

  async findSuggestionIds(productId: string) {
    return [...(this.products.get(productId)?.suggestionIds ?? [])];
  }

  async setSuggestions(productId: string, suggestedProductIds: string[]) {
    const product = this.products.get(productId);
    if (product) product.suggestionIds = [...suggestedProductIds];
  }

  async publicationOf(ids: string[]) {
    return ids.flatMap((id) => {
      const product = this.products.get(id);
      return product && !product.deleted ? [{ id, published: product.status === "published" }] : [];
    });
  }

  given(productId: string, changes: Partial<StoredProduct>): void {
    const product = this.products.get(productId);
    if (product) Object.assign(product, changes);
  }

  // The StockLevels port, read from the same products.
  readonly stockLevels: StockLevels = {
    of: async (variantIds) =>
      [...this.products.values()].flatMap((product) =>
        product.variants
          .filter((variant) => variantIds.includes(variant.id))
          .map((variant) => ({ variantId: variant.id, productId: product.id, productName: product.name, sku: variant.sku, stock: variant.stock, enabled: variant.enabled, productThreshold: product.lowStockThreshold })),
      ),
  };
}

export class InMemoryCatalogLookup implements CatalogLookup {
  types: CategoryTypeRule[] = [
    { id: "t-public", name: "Public", assignment: "multiple", required: true },
    { id: "t-article", name: "Type d'article", assignment: "single", required: true },
  ];
  categories = [
    { id: "cat-men", typeId: "t-public" },
    { id: "cat-women", typeId: "t-public" },
    { id: "cat-tshirts", typeId: "t-article" },
    { id: "cat-jackets", typeId: "t-article" },
  ];
  series = new Map([["series-bandeau", "brand-ltdd"]]);
  charts = new Map([["chart-adult", ["S", "M", "L"]]]);
  colors = [
    { id: "color-black", code: "noir" },
    { id: "color-green", code: "vert" },
  ];

  async categoryTypes() {
    return this.types;
  }

  async categoriesByIds(ids: string[]) {
    return this.categories.filter((category) => ids.includes(category.id));
  }

  async seriesBrand(seriesId: string) {
    return this.series.get(seriesId) ?? null;
  }

  async sizesOfChart(sizeChartId: string) {
    return this.charts.get(sizeChartId) ?? null;
  }

  async colorsByIds(ids: string[]) {
    return this.colors.filter((color) => ids.includes(color.id));
  }
}

export function aProductDraft(changes: Partial<ProductDraft> = {}): ProductDraft {
  return {
    ref: "LTDD-TS-001",
    slug: "t-shirt-main-du-temps",
    name: "T-shirt Main du Temps",
    shortDescription: "",
    description: EMPTY_RICH_DOC,
    brandId: "brand-ltdd",
    seriesId: "series-bandeau",
    categoryIds: ["cat-men", "cat-tshirts"],
    attributes: {},
    basePrice: 10000,
    sizeChartId: "chart-adult",
    availability: "available",
    newOverride: "auto",
    bestSeller: false,
    staffPick: false,
    publishAt: null,
    lowStockThreshold: null,
    seoTitle: null,
    seoDescription: null,
    seoImageId: null,
    ...changes,
  };
}
