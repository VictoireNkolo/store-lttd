import type { DisplayPrice, DisplayPricing, PricePreviewRequest, PriceRequest } from "@/modules/campaigns/ports/display-pricing";
import type { MediaLookup, MediaView } from "@/modules/media/ports/media-lookup";
import type { BrandRecord, CategoryRecord, FilterDefinitions, ProductDetailRecord, SeriesRecord, SizeChartRecord, StoreIndexEntry } from "../application/storefront-types";
import type { SearchHit, StorefrontQueries } from "../ports/storefront-queries";

export function indexEntry(slug: string, overrides: Partial<StoreIndexEntry> = {}): StoreIndexEntry {
  return {
    id: `id-${slug}`,
    ref: `REF-${slug}`,
    slug,
    name: slug,
    shortDescription: `About ${slug}`,
    brand: { id: "brand-1", slug: "ltdd", name: "LTDD" },
    series: null,
    categories: { public: ["hommes"], article: ["t-shirts"] },
    availability: "available",
    newOverride: "auto",
    bestSeller: false,
    staffPick: false,
    staffPickPosition: null,
    lowStockThreshold: null,
    addedAt: new Date("2026-12-01"),
    position: 0,
    colors: [{ id: "c-noir", code: "noir", name: "Noir", hex: "#111111", mediaIds: [`media-${slug}`] }],
    sizeChartSizes: ["S", "M", "L", "XL"],
    variants: [
      { id: `${slug}-M`, colorId: "c-noir", size: "M", stock: 5, price: null },
      { id: `${slug}-L`, colorId: "c-noir", size: "L", stock: 1, price: null },
    ],
    ...overrides,
  };
}

export class InMemoryStorefrontQueries implements StorefrontQueries {
  entries: StoreIndexEntry[] = [];
  hits: SearchHit[] = [];
  seriesRecords: SeriesRecord[] = [];
  brandRecords: BrandRecord[] = [];
  categoryRecords: CategoryRecord[] = [];
  details = new Map<string, Partial<ProductDetailRecord>>();
  // Products that are not published (draft, hidden): read by id for the preview only.
  drafts = new Map<string, StoreIndexEntry>();
  definitionValues: FilterDefinitions = { types: [], brands: [], series: [] };
  sizeChartRecords: SizeChartRecord[] = [];

  async sizeCharts(): Promise<SizeChartRecord[]> {
    return this.sizeChartRecords;
  }

  async index(): Promise<StoreIndexEntry[]> {
    return this.entries;
  }
  async definitions(): Promise<FilterDefinitions> {
    return this.definitionValues;
  }
  async search(): Promise<SearchHit[]> {
    return this.hits;
  }
  async detail(slug: string): Promise<ProductDetailRecord | null> {
    const entry = this.entries.find((candidate) => candidate.slug === slug);
    return entry ? this.recordOf(entry) : null;
  }
  async detailForPreview(productId: string): Promise<ProductDetailRecord | null> {
    const entry = this.entries.find((candidate) => candidate.id === productId) ?? this.drafts.get(productId);
    return entry ? this.recordOf(entry) : null;
  }
  private recordOf(entry: StoreIndexEntry): ProductDetailRecord {
    const slug = entry.slug;
    return {
      ...entry,
      description: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Description." }] }] },
      attributes: { material: "Coton" },
      attributeLabels: { material: "Matière" },
      sizeChart: { sizes: ["S", "M", "L", "XL"], guide: null, guideText: null },
      seoTitle: null,
      seoDescription: null,
      seoImageId: null,
      suggestedProductIds: [],
      ...this.details.get(slug),
    };
  }
  async categories(): Promise<CategoryRecord[]> {
    return this.categoryRecords;
  }
  async series(): Promise<SeriesRecord[]> {
    return this.seriesRecords;
  }
  async brands(): Promise<BrandRecord[]> {
    return this.brandRecords;
  }
}

// Pricing double: a percentage discount per product, applied the way the real port would report it.
export class FakePricing implements DisplayPricing {
  basePrice = 10_000;
  discounts = new Map<string, number>();
  variantPrices = new Map<string, number>();

  async previewPrices(requests: readonly PricePreviewRequest[]): Promise<DisplayPrice[]> {
    return this.compute(requests, (request) => (request as PricePreviewRequest).referencePrice);
  }

  async pricesFor(requests: readonly PriceRequest[]): Promise<DisplayPrice[]> {
    return this.compute(requests, () => undefined);
  }

  private compute(requests: readonly PriceRequest[], typedPrice: (request: PriceRequest) => number | undefined): DisplayPrice[] {
    return requests.map((request) => {
      const referencePrice = typedPrice(request) ?? (request.variantId ? this.variantPrices.get(request.variantId) : undefined) ?? this.basePrice;
      const percent = this.discounts.get(request.productId) ?? null;
      const displayPrice = percent ? Math.round((referencePrice * (100 - percent)) / 100 / 100) * 100 : referencePrice;
      return {
        productId: request.productId,
        variantId: request.variantId ?? null,
        referencePrice,
        displayPrice,
        discountPercent: percent,
        campaign: percent ? { id: "camp", name: "Soldes", badgeLabel: `-${percent} %`, endsAt: new Date("2026-12-31T22:59:00Z") } : null,
      };
    });
  }
}

export const fakeMedia: MediaLookup = {
  viewsOf: async (ids) => ids.map((id): MediaView => ({ id, revision: 1, kind: "image", alt: `alt ${id}`, width: 800, height: 1000, openGraphUrl: `/medias/${id}/1/og.webp` })),
};
