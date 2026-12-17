import { sortItems, type SortSpec } from "@/shared/kernel/sorting";
import { displayStatusOf, type Ambassador, type AmbassadorDisplayStatus } from "./ambassador";

// Columns the list of ambassadors can be sorted by (BO-03.2): a white list. "position" is the order of the storefront.
export const AMBASSADOR_SORT_FIELDS = ["position", "name", "status", "rights"] as const;
export type AmbassadorSortField = (typeof AMBASSADOR_SORT_FIELDS)[number];
export const AMBASSADOR_STATUS_FILTERS: readonly AmbassadorDisplayStatus[] = ["draft", "published", "hidden", "consentMissing"];

export const DEFAULT_AMBASSADOR_SORT: SortSpec<AmbassadorSortField> = { field: "position", direction: "asc" };

export type AmbassadorListQuery = { status?: AmbassadorDisplayStatus; sort: SortSpec<AmbassadorSortField> };

// The status filter follows what the list shows ("Sans consentement" included); the sort is applied here.
export function filterAndSortAmbassadors<T extends Ambassador>(items: readonly T[], query: AmbassadorListQuery): T[] {
  const matching = items.filter((ambassador) => !query.status || displayStatusOf(ambassador) === query.status);
  return sortItems(matching, query.sort, {
    position: (ambassador) => ambassador.position,
    name: (ambassador) => ambassador.name,
    status: (ambassador) => displayStatusOf(ambassador),
    rights: (ambassador) => ambassador.consentDate,
  });
}
