import type { RichDoc } from "@/shared/kernel/rich-text";
import type { SizeGuide } from "./storefront-types";

export type VisibleStatus = "published" | "hidden";

export type CategoryTypeInput = {
  name: string;
  slug: string;
  assignment: "single" | "multiple";
  required: boolean;
  showInFilters: boolean;
  showInMenu: boolean;
  showOnHome: boolean;
  status: VisibleStatus;
};

export type CategoryInput = {
  typeId: string;
  parentId: string | null;
  name: string;
  slug: string;
  description: string;
  sizeChartId: string | null;
  showOnHome: boolean;
  showInMenu: boolean;
  status: VisibleStatus;
  seoTitle: string | null;
  seoDescription: string | null;
  seoImageId: string | null;
  // Home tile (4:5) and page banner (16:9), media identifiers.
  imageId: string | null;
  bannerId: string | null;
};

export type BrandInput = {
  name: string;
  slug: string;
  description: string;
  links: string[];
  showOnHome: boolean;
  status: VisibleStatus;
  seoTitle: string | null;
  seoDescription: string | null;
  seoImageId: string | null;
  // The light logo is shown on a light background, the dark one on a dark background.
  logoLightId: string | null;
  logoDarkId: string | null;
  bannerId: string | null;
};

export type SeriesInput = {
  brandId: string;
  name: string;
  slug: string;
  description: string;
  background: "light" | "dark";
  collection: string | null;
  featured: boolean;
  status: VisibleStatus;
  seoTitle: string | null;
  seoDescription: string | null;
  seoImageId: string | null;
  visualId: string | null;
};

export type ColorInput = { code: string; name: string; hex: string };
// The guide is the measurements table shown in the product modal and on /guide-des-tailles (docs/commun/02 §1).
export type SizeChartInput = { slug: string; name: string; sizes: string[]; guide: SizeGuide | null; guideText: RichDoc | null };
// What the form sends: the text is a raw editor document, sanitized by the service before it reaches the port.
export type SizeChartFormInput = Omit<SizeChartInput, "guideText"> & { guideText: unknown };
export type AttributeInput = { key: string; label: string };

export type TaxonomyEntity = "categoryType" | "category" | "brand" | "series" | "color" | "sizeChart" | "attribute";
