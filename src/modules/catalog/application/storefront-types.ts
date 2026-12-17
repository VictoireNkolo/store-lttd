import type { RichDoc } from "@/shared/kernel/rich-text";
import type { MediaView } from "@/modules/media/ports/media-lookup";
import type { WornByView } from "../ports/worn-by";

// Storefront reads of the catalog (docs/front-office/03, 04). Everything here is plain data: the views are
// serializable and safe for the browser. Prices never appear in the index: they come from the `pricing.display` port.

export type Availability = "available" | "comingSoon" | "unavailable";

export type StoreVariant = { id: string; colorId: string; size: string; stock: number; price: number | null };
export type StoreColor = { id: string; code: string; name: string; hex: string; mediaIds: string[] };

// One published product, with what filtering and sorting need.
export type StoreIndexEntry = {
  id: string;
  ref: string;
  slug: string;
  name: string;
  shortDescription: string;
  brand: { id: string; slug: string; name: string };
  series: { id: string; slug: string; name: string } | null;
  // Category slugs by category type slug; a product in a child category also carries its parent.
  categories: Record<string, string[]>;
  availability: Availability;
  newOverride: "auto" | "yes" | "no";
  bestSeller: boolean;
  staffPick: boolean;
  staffPickPosition: number | null;
  lowStockThreshold: number | null;
  addedAt: Date;
  position: number;
  colors: StoreColor[];
  // Sizes of the product's grid, in order.
  sizeChartSizes: string[];
  // Enabled variants only.
  variants: StoreVariant[];
};

export type FilterCategory = { id: string; slug: string; name: string; parentId: string | null };
export type FilterDefinitions = {
  types: { slug: string; name: string; categories: FilterCategory[] }[];
  brands: { id: string; slug: string; name: string }[];
  series: { id: string; slug: string; name: string; brandId: string }[];
};

export type SeriesRecord = {
  id: string;
  slug: string;
  name: string;
  description: string;
  visualId: string | null;
  background: "light" | "dark";
  brand: { id: string; slug: string; name: string };
  seoTitle: string | null;
  seoDescription: string | null;
  seoImageId: string | null;
};

export type BrandRecord = {
  id: string;
  slug: string;
  name: string;
  description: string;
  logoDarkId: string | null;
  logoLightId: string | null;
  bannerId: string | null;
  showOnHome: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  seoImageId: string | null;
};

export type CategoryRecord = {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageId: string | null;
  bannerId: string | null;
  typeSlug: string;
  typeName: string;
  typeShowInMenu: boolean;
  typeShowOnHome: boolean;
  parentId: string | null;
  showInMenu: boolean;
  showOnHome: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  seoImageId: string | null;
};

export type SizeGuide = { columns: string[]; rows: { label: string; values: string[] }[] };

// A guide is a measurements table, a free text ("Comment mesurer", "Taille unique"), or both.
export type SizeChartRecord = { slug: string; name: string; guide: SizeGuide | null; guideText: RichDoc | null };
export type SizeGuideView = { slug: string; name: string; guide: SizeGuide | null; textHtml: string };

export type ProductDetailRecord = StoreIndexEntry & {
  description: unknown;
  attributes: Record<string, string>;
  attributeLabels: Record<string, string>;
  sizeChart: { sizes: string[]; guide: SizeGuide | null; guideText: RichDoc | null };
  seoTitle: string | null;
  seoDescription: string | null;
  seoImageId: string | null;
  // Hand-picked suggestions, in order; they may be unpublished since (decision of 12 Dec 2026).
  suggestedProductIds: string[];
};

// --- Views -------------------------------------------------------------------------------------------

export type PriceView = {
  referencePrice: number;
  displayPrice: number;
  discountPercent: number | null;
  campaignBadge: string | null;
  campaignEndsAt: string | null;
};

export const PRODUCT_BADGES = ["new", "staffPick", "bestSeller", "comingSoon", "soldOut"] as const;
export type ProductBadge = (typeof PRODUCT_BADGES)[number];

export type ProductCardView = {
  id: string;
  ref: string;
  slug: string;
  name: string;
  series: { slug: string; name: string } | null;
  image: MediaView | null;
  price: PriceView;
  badges: ProductBadge[];
};

export type StockState = "in" | "low" | "out";

export type DetailVariantView = { id: string; colorId: string; size: string; stock: number; state: StockState; price: PriceView };
export type DetailColorView = { id: string; code: string; name: string; hex: string; images: MediaView[]; state: StockState };

export type ProductDetailView = {
  id: string;
  ref: string;
  slug: string;
  name: string;
  shortDescription: string;
  // Produced on the server by richDocToHtml from the sanitized document: safe to render as is.
  descriptionHtml: string;
  brand: { slug: string; name: string };
  series: { slug: string; name: string } | null;
  badges: ProductBadge[];
  availability: Availability;
  price: PriceView;
  colors: DetailColorView[];
  sizes: string[];
  variants: DetailVariantView[];
  attributes: { label: string; value: string }[];
  sizeGuide: SizeGuide | null;
  sizeGuideHtml: string;
  related: ProductCardView[];
  wornBy: WornByView[];
  // Own SEO texts of the product (null: the seo module generates them from the site defaults) and its 1200 × 630 card.
  seo: { title: string | null; description: string | null; imageUrl: string | null };
};

export type SortKey = "new" | "price-asc" | "price-desc" | "relevance";
export type SelectionKey = "new" | "best-sellers" | "staff-picks";

export type StoreFilters = {
  // Category slugs chosen, by category type slug.
  categories: Record<string, string[]>;
  brands: string[];
  series: string[];
  sizes: string[];
  colors: string[];
  priceMin: number | null;
  priceMax: number | null;
  inStock: boolean;
  onSale: boolean;
  selection: SelectionKey | null;
};

export type StoreQuery = StoreFilters & { search: string; sort: SortKey | null; page: number };

// Products a page limits the Store to (campaign page): not in the URL, the page imposes it again at each request.
export type StoreRestriction = { productIds: readonly string[] };

export type FacetCounts = {
  categories: Record<string, Record<string, number>>;
  brands: Record<string, number>;
  series: Record<string, number>;
  sizes: Record<string, number>;
  colors: Record<string, number>;
  inStock: number;
  onSale: number;
  priceBounds: { min: number; max: number } | null;
};

export type StoreListing = {
  items: ProductCardView[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  sort: SortKey;
  facets: FacetCounts;
  definitions: FilterDefinitions;
  colors: { code: string; name: string; hex: string }[];
  // Sizes of the listed products, in the order of their grids.
  sizes: string[];
  // Suggested best-sellers for the empty state.
  suggestions: ProductCardView[];
};

export type SuggestionView = { slug: string; name: string; image: MediaView | null; price: PriceView };

export type MenuCatalog = {
  columns: { typeSlug: string; typeName: string; categories: { slug: string; name: string; href: string }[] }[];
  series: { slug: string; name: string; visual: MediaView | null; background: "light" | "dark" }[];
};

export type SeriesCardView = { slug: string; name: string; description: string; visual: MediaView | null; background: "light" | "dark"; productCount: number };
export type BrandView = { slug: string; name: string; description: string; logoDark: MediaView | null; logoLight: MediaView | null; banner: MediaView | null };
export type CategoryTileView = { slug: string; typeSlug: string; name: string; image: MediaView | null; href: string };
