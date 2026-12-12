import type { TaxonomyEntity } from "./taxonomy";

export type PermissionKeyForAudit = "categories" | "series" | "products";

// Journal module = permission key of the admin screen (docs/back-office/02 §2).
export const AUDIT_MODULE: Record<TaxonomyEntity, PermissionKeyForAudit> = {
  categoryType: "categories",
  category: "categories",
  brand: "series",
  series: "series",
  color: "products",
  sizeChart: "products",
  attribute: "products",
};
