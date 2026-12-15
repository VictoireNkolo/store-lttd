import type { RichDoc } from "@/shared/kernel/rich-text";

export type ProductStatus = "draft" | "published" | "hidden" | "archived";
export type Availability = "available" | "comingSoon" | "unavailable";
export type NewOverride = "auto" | "yes" | "no";

// Editable fields of the product editor (docs/back-office/05 §6). Media come with lot 4.
export type ProductDraft = {
  ref: string;
  slug: string;
  name: string;
  shortDescription: string;
  // Tiptap document, sanitized by SaveProduct before it is stored (security skill).
  description: RichDoc;
  brandId: string;
  seriesId: string | null;
  categoryIds: string[];
  attributes: Record<string, string>;
  basePrice: number;
  sizeChartId: string;
  availability: Availability;
  newOverride: NewOverride;
  bestSeller: boolean;
  staffPick: boolean;
  publishAt: Date | null;
  // Replaces the Commerce setting for this product; null follows the setting (BO-05 §7).
  lowStockThreshold: number | null;
  seoTitle: string | null;
  seoDescription: string | null;
  // 1200 × 630 share image (docs/back-office/07 §6).
  seoImageId: string | null;
};

export type StoredVariant = {
  id: string;
  colorId: string;
  size: string;
  sku: string;
  stock: number;
  enabled: boolean;
  // Specific price (FCFA) of the variant; null follows the product base price.
  price: number | null;
};

export type ProductForPublication = {
  id: string;
  name: string;
  status: ProductStatus;
  imageCount: number;
  basePrice: number;
  categoryTypeIds: string[];
  variants: { enabled: boolean; stock: number }[];
};
