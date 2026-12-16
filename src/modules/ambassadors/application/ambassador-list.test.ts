import { describe, expect, it } from "vitest";
import type { Ambassador } from "./ambassador";
import { filterAndSortAmbassadors } from "./ambassador-list";

const now = new Date("2026-12-12T10:00:00Z");

function anAmbassador(overrides: Partial<Ambassador>): Ambassador {
  return {
    id: "a",
    position: 0,
    updatedAt: now,
    name: "Ambassadeur",
    nickname: "",
    slug: "ambassadeur",
    profile: "",
    portraitId: "p",
    bio: "",
    instagram: "",
    tiktok: "",
    otherLinks: [],
    lookCaption: "",
    galleryIds: [],
    videos: [],
    productIds: [],
    campaigns: [],
    consentDate: new Date("2026-01-01T00:00:00Z"),
    consentEndDate: new Date("2027-12-31T00:00:00Z"),
    consentDocumentId: "d",
    showOnHome: false,
    status: "published",
    seoTitle: "",
    seoDescription: "",
    seoImageId: null,
    ...overrides,
  };
}

const ambassadors = [
  anAmbassador({ id: "1", name: "Zoé", position: 0 }),
  anAmbassador({ id: "2", name: "Awa", position: 1, consentEndDate: new Date("2026-06-01T00:00:00Z") }),
  anAmbassador({ id: "3", name: "Marc", position: 2, status: "draft", consentEndDate: null }),
];

describe("list of ambassadors [BO-03.2]", () => {
  it("filters on the status the list shows, rights expired included", () => {
    expect(filterAndSortAmbassadors(ambassadors, { status: "rightsExpired", sort: { field: "position", direction: "asc" }, now }).map((item) => item.id)).toEqual(["2"]);
    expect(filterAndSortAmbassadors(ambassadors, { status: "published", sort: { field: "position", direction: "asc" }, now }).map((item) => item.id)).toEqual(["1"]);
  });

  it("sorts by name, and by end of the rights with the open-ended ones last", () => {
    expect(filterAndSortAmbassadors(ambassadors, { sort: { field: "name", direction: "asc" }, now }).map((item) => item.name)).toEqual(["Awa", "Marc", "Zoé"]);
    expect(filterAndSortAmbassadors(ambassadors, { sort: { field: "rights", direction: "asc" }, now }).map((item) => item.id)).toEqual(["2", "1", "3"]);
  });
});
