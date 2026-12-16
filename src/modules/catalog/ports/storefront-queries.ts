import type { BrandRecord, CategoryRecord, FilterDefinitions, ProductDetailRecord, SeriesRecord, SizeChartRecord, StoreIndexEntry } from "../application/storefront-types";

export type SearchHit = { id: string; score: number };

// Reading side of the catalog for the storefront (docs/front-office/03, 04). Published, non-deleted data only.
export interface StorefrontQueries {
  // Published products visible at `now` (scheduled publication reached), with enabled variants.
  index(now: Date): Promise<StoreIndexEntry[]>;
  definitions(): Promise<FilterDefinitions>;
  // Accent- and case-insensitive search (name, reference, brand, series, categories, short description).
  search(term: string): Promise<SearchHit[]>;
  detail(slug: string, now: Date): Promise<ProductDetailRecord | null>;
  // Any product that is not in the trash, whatever its status or publication date: the signed preview of the admin (BO-03.5).
  detailForPreview(productId: string): Promise<ProductDetailRecord | null>;
  categories(): Promise<CategoryRecord[]>;
  series(): Promise<SeriesRecord[]>;
  brands(): Promise<BrandRecord[]>;
  // Every size chart, in the admin order, with its measurements table.
  sizeCharts(): Promise<SizeChartRecord[]>;
}
