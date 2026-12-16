import { describe, expect, it } from "vitest";
import type { AwardWithCategory } from "../ports/award-repository";
import { filterAndSortAwards } from "./award-list";

function anAward(overrides: Partial<AwardWithCategory>): AwardWithCategory {
  return {
    id: "a",
    position: 0,
    updatedAt: new Date("2026-12-12T10:00:00Z"),
    name: "Trophée",
    slug: "trophee",
    event: "",
    organizer: "",
    categoryId: "c1",
    categoryName: "Trophée",
    year: 2020,
    month: null,
    location: "",
    laureate: "brand",
    presentation: { type: "doc", content: [] },
    photoId: null,
    trophyPhotoId: null,
    certificateId: null,
    ceremonyPhotoIds: [],
    externalLink: null,
    productIds: [],
    showOnHome: false,
    status: "published",
    seoTitle: "",
    seoDescription: "",
    seoImageId: null,
    ...overrides,
  };
}

const awards = [
  anAward({ id: "1", name: "B", year: 2021, position: 0 }),
  anAward({ id: "2", name: "A", year: 2019, position: 1, categoryId: "c2", categoryName: "Prix", status: "draft" }),
];

describe("list of rewards [BO-03.2]", () => {
  it("filters by status and by category", () => {
    expect(filterAndSortAwards(awards, { status: "draft", sort: { field: "position", direction: "asc" } }).map((award) => award.id)).toEqual(["2"]);
    expect(filterAndSortAwards(awards, { categoryId: "c1", sort: { field: "position", direction: "asc" } }).map((award) => award.id)).toEqual(["1"]);
  });

  it("sorts by year, in both directions", () => {
    expect(filterAndSortAwards(awards, { sort: { field: "year", direction: "asc" } }).map((award) => award.year)).toEqual([2019, 2021]);
    expect(filterAndSortAwards(awards, { sort: { field: "year", direction: "desc" } }).map((award) => award.year)).toEqual([2021, 2019]);
  });
});
