import type { RichDoc } from "@/shared/kernel/rich-text";
import type { ProductDraft, ProductStatus } from "../application/product";
import type { SizeGuide } from "../application/size-guide";

export const ADMIN_PAGE_SIZE = 25;

export const PRODUCT_SORT_FIELDS = ["name", "ref", "price", "status", "updated"] as const;
export type ProductSortField = (typeof PRODUCT_SORT_FIELDS)[number];

export type ProductListFilter = {
  sort?: { field: ProductSortField; direction: "asc" | "desc" };
  search?: string;
  status?: ProductStatus;
  categoryId?: string;
  seriesId?: string;
  lowStockOnly?: boolean;
  page: number;
};

export type ProductListItem = {
  id: string;
  ref: string;
  name: string;
  status: ProductStatus;
  seriesName: string | null;
  categoryNames: string[];
  basePrice: number;
  totalStock: number;
  soldOutCount: number;
  lowStockCount: number;
  updatedAt: Date;
};

export type Page<T> = { items: T[]; total: number; page: number; pageCount: number };

export type StockGrid = {
  productId: string;
  colors: { id: string; name: string; hex: string }[];
  sizes: string[];
  cells: { variantId: string; colorId: string; size: string; sku: string; stock: number; enabled: boolean; price: number | null }[];
};

export type Option = { id: string; name: string };

export type EditorOptions = {
  brands: Option[];
  series: (Option & { brandId: string })[];
  categoryTypes: (Option & { assignment: "single" | "multiple"; required: boolean; categories: Option[] })[];
  sizeCharts: (Option & { sizes: string[] })[];
  colors: (Option & { hex: string })[];
  attributes: { key: string; label: string }[];
};

export type ProductColorMedia = { colorId: string; name: string; hex: string; mediaIds: string[] };

export type ProductEditorData = ProductDraft & {
  id: string;
  status: ProductStatus;
  colorIds: string[];
  // Ordered images of each color of the product (identifiers of the media module).
  colorMedia: ProductColorMedia[];
  // Hand-picked suggestions of the product modal, in order.
  suggestedProductIds: string[];
  updatedAt: Date;
};

export interface CatalogAdminQueries {
  listProducts(filter: ProductListFilter): Promise<Page<ProductListItem>>;
  stockGrid(productId: string): Promise<StockGrid | null>;
  stockGrids(productIds: string[]): Promise<Map<string, StockGrid>>;
  editorOptions(): Promise<EditorOptions>;
  productForEditor(productId: string): Promise<ProductEditorData | null>;
}

export type TaxonomyLists = {
  categoryTypes: { id: string; name: string; slug: string; assignment: "single" | "multiple"; required: boolean; showInFilters: boolean; showInMenu: boolean; showOnHome: boolean; status: "draft" | "published" | "hidden" | "archived"; categoryCount: number }[];
  categories: { id: string; typeId: string; parentId: string | null; name: string; slug: string; description: string; sizeChartId: string | null; showOnHome: boolean; showInMenu: boolean; status: "draft" | "published" | "hidden" | "archived"; productCount: number; seoTitle: string | null; seoDescription: string | null; seoImageId: string | null; imageId: string | null; bannerId: string | null }[];
  brands: { id: string; name: string; slug: string; description: string; links: string[]; isPrimary: boolean; showOnHome: boolean; status: "draft" | "published" | "hidden" | "archived"; seriesCount: number; productCount: number; seoTitle: string | null; seoDescription: string | null; seoImageId: string | null; logoLightId: string | null; logoDarkId: string | null; bannerId: string | null }[];
  series: { id: string; brandId: string; name: string; slug: string; description: string; background: "light" | "dark"; collection: string | null; featured: boolean; status: "draft" | "published" | "hidden" | "archived"; productCount: number; seoTitle: string | null; seoDescription: string | null; seoImageId: string | null; visualId: string | null }[];
  colors: { id: string; code: string; name: string; hex: string; usage: number }[];
  sizeCharts: { id: string; slug: string; name: string; sizes: string[]; guide: SizeGuide | null; guideText: RichDoc | null; usage: number }[];
  attributes: { id: string; key: string; label: string }[];
};

export interface TaxonomyQueries {
  taxonomyLists(): Promise<TaxonomyLists>;
}
