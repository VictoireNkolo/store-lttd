import { sortItems, type SortSpec } from "@/shared/kernel/sorting";
import type { PageListItem } from "../ports/page-repository";
import { PAGE_KINDS, type PageKind, type PageStatus } from "./page";

// Columns the list of pages can be sorted by (BO-03.2): a white list, so an address cannot ask for another column.
export const PAGE_SORT_FIELDS = ["title", "slug", "kind", "status", "updated"] as const;
export type PageSortField = (typeof PAGE_SORT_FIELDS)[number];

export const PAGE_STATUSES: readonly PageStatus[] = ["draft", "published", "hidden", "archived"];
export { PAGE_KINDS };

export type PageListQuery = { status?: PageStatus; kind?: PageKind; sort: SortSpec<PageSortField> };

// The pages are few: the repository finds them by search, and the rest is filtered and sorted here.
export function filterAndSortPages(items: readonly PageListItem[], query: PageListQuery): PageListItem[] {
  const matching = items.filter((page) => (!query.status || page.status === query.status) && (!query.kind || page.kind === query.kind));
  return sortItems(matching, query.sort, {
    title: (page) => page.title,
    slug: (page) => page.slug,
    kind: (page) => page.kind,
    status: (page) => page.status,
    updated: (page) => page.updatedAt,
  });
}
