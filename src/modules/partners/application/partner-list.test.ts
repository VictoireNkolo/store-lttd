import { describe, expect, it } from "vitest";
import type { PartnerListItem } from "../ports/partner-repository";
import { filterAndSortPartners } from "./partner-list";

function aPartner(overrides: Partial<PartnerListItem>): PartnerListItem {
  return {
    id: "p",
    position: 0,
    updatedAt: new Date("2026-12-12T10:00:00Z"),
    name: "Partenaire",
    slug: "partenaire",
    acronym: "",
    categoryId: "c",
    role: "",
    description: "",
    logoDarkId: null,
    logoLightId: null,
    link: null,
    openInNewTab: true,
    showOnHome: false,
    showOnPage: true,
    startsAt: null,
    endsAt: null,
    status: "published",
    categoryName: "Technologie",
    categorySlug: "tech",
    ...overrides,
  };
}

const partners = [
  aPartner({ id: "1", name: "Crina", position: 0, categoryName: "Technologie" }),
  aPartner({ id: "2", name: "Altitude", position: 1, categoryName: "Médias", status: "draft" }),
  aPartner({ id: "3", name: "Zéro", position: 2, categoryName: "Médias", status: "hidden" }),
];

describe("list of partners [BO-03.2]", () => {
  it("keeps the order of the storefront by default and filters by status", () => {
    expect(filterAndSortPartners(partners, { sort: { field: "position", direction: "asc" } }).map((partner) => partner.id)).toEqual(["1", "2", "3"]);
    expect(filterAndSortPartners(partners, { status: "draft", sort: { field: "position", direction: "asc" } }).map((partner) => partner.id)).toEqual(["2"]);
  });

  it("sorts by name or by type, in both directions", () => {
    expect(filterAndSortPartners(partners, { sort: { field: "name", direction: "asc" } }).map((partner) => partner.name)).toEqual(["Altitude", "Crina", "Zéro"]);
    expect(filterAndSortPartners(partners, { sort: { field: "category", direction: "desc" } }).map((partner) => partner.id)).toEqual(["1", "2", "3"]);
  });
});
