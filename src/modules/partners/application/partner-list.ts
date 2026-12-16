import { sortItems, type SortSpec } from "@/shared/kernel/sorting";
import type { PartnerListItem } from "../ports/partner-repository";
import type { PartnerStatus } from "./partner";

// Columns the list of partners can be sorted by (BO-03.2): a white list. "position" is the order of the storefront.
export const PARTNER_SORT_FIELDS = ["position", "name", "category", "status"] as const;
export type PartnerSortField = (typeof PARTNER_SORT_FIELDS)[number];
export const PARTNER_STATUSES: readonly PartnerStatus[] = ["draft", "published", "hidden"];

export const DEFAULT_PARTNER_SORT: SortSpec<PartnerSortField> = { field: "position", direction: "asc" };

export type PartnerListQuery = { status?: PartnerStatus; sort: SortSpec<PartnerSortField> };

// The repository finds the partners by search and type; the status filter and the sort are applied here.
export function filterAndSortPartners(items: readonly PartnerListItem[], query: PartnerListQuery): PartnerListItem[] {
  const matching = items.filter((partner) => !query.status || partner.status === query.status);
  return sortItems(matching, query.sort, {
    position: (partner) => partner.position,
    name: (partner) => partner.name,
    category: (partner) => partner.categoryName,
    status: (partner) => partner.status,
  });
}
