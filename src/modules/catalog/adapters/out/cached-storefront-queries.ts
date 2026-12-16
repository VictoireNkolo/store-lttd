import { unstable_cache } from "next/cache";
import type { BrandRecord, CategoryRecord, FilterDefinitions, ProductDetailRecord, SeriesRecord, SizeChartRecord, StoreIndexEntry } from "../../application/storefront-types";
import type { SearchHit, StorefrontQueries } from "../../ports/storefront-queries";

// Safety net for the scheduled publication (`publishAt`) and the moment a product leaves the "new" window.
const REVALIDATE_SECONDS = 60;
const TAGS = ["products", "categories", "series", "brands", "media", "settings"];

// Reads that every storefront page needs are cached and invalidated by the tags the admin actions already
// revalidate. The cache stores JSON: dates are restored here. Search and product detail stay live.
export class CachedStorefrontQueries implements StorefrontQueries {
  private readonly cachedIndex: () => Promise<(Omit<StoreIndexEntry, "addedAt"> & { addedAt: string })[]>;
  private readonly cachedDefinitions: () => Promise<FilterDefinitions>;
  private readonly cachedCategories: () => Promise<CategoryRecord[]>;
  private readonly cachedSeries: () => Promise<SeriesRecord[]>;
  private readonly cachedBrands: () => Promise<BrandRecord[]>;
  private readonly cachedSizeCharts: () => Promise<SizeChartRecord[]>;

  constructor(private readonly source: StorefrontQueries) {
    const options = { tags: TAGS, revalidate: REVALIDATE_SECONDS };
    // The cache key carries the minute, so that a product scheduled for publication shows up within a minute.
    this.cachedIndex = unstable_cache(async () => (await source.index(new Date())).map((entry) => ({ ...entry, addedAt: entry.addedAt.toISOString() })), ["storefront-index"], options);
    this.cachedDefinitions = unstable_cache(() => source.definitions(), ["storefront-definitions"], options);
    this.cachedCategories = unstable_cache(() => source.categories(), ["storefront-categories"], options);
    this.cachedSeries = unstable_cache(() => source.series(), ["storefront-series"], options);
    this.cachedBrands = unstable_cache(() => source.brands(), ["storefront-brands"], options);
    this.cachedSizeCharts = unstable_cache(() => source.sizeCharts(), ["storefront-size-charts"], options);
  }

  async index(): Promise<StoreIndexEntry[]> {
    return (await this.cachedIndex()).map((entry) => ({ ...entry, addedAt: new Date(entry.addedAt) }));
  }
  definitions = () => this.cachedDefinitions();
  categories = () => this.cachedCategories();
  series = () => this.cachedSeries();
  brands = () => this.cachedBrands();
  sizeCharts = () => this.cachedSizeCharts();
  search = (term: string): Promise<SearchHit[]> => this.source.search(term);
  detail = (slug: string, now: Date): Promise<ProductDetailRecord | null> => this.source.detail(slug, now);
  detailForPreview = (productId: string): Promise<ProductDetailRecord | null> => this.source.detailForPreview(productId);
}
