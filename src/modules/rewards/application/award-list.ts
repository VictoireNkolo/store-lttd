import { sortItems, type SortSpec } from "@/shared/kernel/sorting";
import type { AwardWithCategory } from "../ports/award-repository";
import type { AwardStatus } from "./award";

// Columns the list of rewards can be sorted by (BO-03.2): a white list. "position" is the manual order of the storefront.
export const AWARD_SORT_FIELDS = ["position", "name", "year", "category", "status"] as const;
export type AwardSortField = (typeof AWARD_SORT_FIELDS)[number];
export const AWARD_STATUSES: readonly AwardStatus[] = ["draft", "published", "hidden"];

export const DEFAULT_AWARD_SORT: SortSpec<AwardSortField> = { field: "position", direction: "asc" };

export type AwardListQuery = { status?: AwardStatus; categoryId?: string; sort: SortSpec<AwardSortField> };

// The repository finds the rewards by search; the status and category filters and the sort are applied here.
export function filterAndSortAwards(items: readonly AwardWithCategory[], query: AwardListQuery): AwardWithCategory[] {
  const matching = items.filter((award) => (!query.status || award.status === query.status) && (!query.categoryId || award.categoryId === query.categoryId));
  return sortItems(matching, query.sort, {
    position: (award) => award.position,
    name: (award) => award.name,
    year: (award) => award.year,
    category: (award) => award.categoryName,
    status: (award) => award.status,
  });
}
