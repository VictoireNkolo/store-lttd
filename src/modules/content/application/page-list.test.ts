import { describe, expect, it } from "vitest";
import type { PageListItem } from "../ports/page-repository";
import { filterAndSortPages } from "./page-list";

function aPage(overrides: Partial<PageListItem>): PageListItem {
  return { id: "p", slug: "page", kind: "institutional", status: "draft", position: 0, updatedAt: new Date("2026-12-10T10:00:00Z"), title: "Page", hasUnpublishedChanges: false, ...overrides };
}

const pages = [
  aPage({ id: "1", title: "Conditions", slug: "conditions", status: "published", updatedAt: new Date("2026-12-11T10:00:00Z") }),
  aPage({ id: "2", title: "Accueil", slug: "accueil", kind: "system", status: "published", updatedAt: new Date("2026-12-09T10:00:00Z") }),
  aPage({ id: "3", title: "Brouillon", slug: "brouillon", status: "draft" }),
];

describe("list of pages [BO-03.2]", () => {
  it("filters by status and by kind", () => {
    expect(filterAndSortPages(pages, { status: "published", sort: { field: "title", direction: "asc" } }).map((page) => page.id)).toEqual(["2", "1"]);
    expect(filterAndSortPages(pages, { kind: "system", sort: { field: "title", direction: "asc" } }).map((page) => page.id)).toEqual(["2"]);
  });

  it("sorts by a column, in both directions", () => {
    expect(filterAndSortPages(pages, { sort: { field: "title", direction: "asc" } }).map((page) => page.title)).toEqual(["Accueil", "Brouillon", "Conditions"]);
    expect(filterAndSortPages(pages, { sort: { field: "updated", direction: "desc" } }).map((page) => page.id)).toEqual(["1", "3", "2"]);
  });
});
