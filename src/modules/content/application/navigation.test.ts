import { describe, expect, it } from "vitest";
import { buildMenu, hrefFor, isSafeLink, type MenuEntryRecord, type VisibilityFacts } from "./navigation";

const none: VisibilityFacts = { campaignActive: false, awardsPublished: false, partnersPublished: false, ambassadorsDisplayable: false };

function entry(overrides: Partial<MenuEntryRecord> & { id: string }): MenuEntryRecord {
  return {
    placement: "main",
    label: overrides.id,
    targetKind: "store",
    targetValue: "",
    visibility: "always",
    parentId: null,
    position: 1,
    status: "published",
    ...overrides,
  };
}

describe("menu rules", () => {
  it("[FO-01.2] orders entries by position and puts children under their parent", () => {
    const menu = buildMenu(
      [
        entry({ id: "b", position: 2 }),
        entry({ id: "a", position: 1 }),
        entry({ id: "child-2", parentId: "a", position: 2 }),
        entry({ id: "child-1", parentId: "a", position: 1 }),
      ],
      "main",
      none,
    );

    expect(menu.map((node) => node.id)).toEqual(["a", "b"]);
    expect(menu[0]?.children.map((node) => node.id)).toEqual(["child-1", "child-2"]);
  });

  it("[FO-01.2] leaves out unpublished entries and other placements", () => {
    const menu = buildMenu([entry({ id: "a" }), entry({ id: "hidden", status: "hidden" }), entry({ id: "foot", placement: "footerHelp" })], "main", none);

    expect(menu.map((node) => node.id)).toEqual(["a"]);
  });

  it("[FO-01.3] shows the sales entry only while a campaign is active", () => {
    const sales = entry({ id: "sales", targetKind: "campaign", visibility: "campaignActive" });

    expect(buildMenu([sales], "main", none)).toHaveLength(0);
    expect(buildMenu([sales], "main", { ...none, campaignActive: true })).toHaveLength(1);
  });

  it("hides Rewards, Partners and Ambassadors until they have content", () => {
    const entries = [
      entry({ id: "rewards", visibility: "awardsPublished" }),
      entry({ id: "partners", visibility: "partnersPublished" }),
      entry({ id: "ambassadors", visibility: "ambassadorsDisplayable" }),
    ];

    expect(buildMenu(entries, "main", { ...none, partnersPublished: true }).map((node) => node.id)).toEqual(["partners"]);
  });

  it("builds the address of every kind of target", () => {
    expect(hrefFor({ targetKind: "store", targetValue: "" })).toBe("/store");
    expect(hrefFor({ targetKind: "series", targetValue: "bandeau" })).toBe("/series/bandeau");
    expect(hrefFor({ targetKind: "category", targetValue: "public/hommes" })).toBe("/store/public/hommes");
    expect(hrefFor({ targetKind: "brand", targetValue: "ltdd" })).toBe("/marques/ltdd");
    expect(hrefFor({ targetKind: "page", targetValue: "faq" })).toBe("/faq");
    expect(hrefFor({ targetKind: "url", targetValue: "https://example.com" })).toBe("https://example.com");
  });

  it("never links to a script or to a protocol-relative address", () => {
    expect(isSafeLink("javascript:alert(1)")).toBe(false);
    expect(isSafeLink("//evil.example")).toBe(false);
    expect(hrefFor({ targetKind: "url", targetValue: "javascript:alert(1)" })).toBe("/");
    expect(isSafeLink("/faq")).toBe(true);
  });

  it("marks external addresses so that they open in a new tab", () => {
    const [node] = buildMenu([entry({ id: "ext", targetKind: "url", targetValue: "https://example.com" })], "main", none);

    expect(node?.external).toBe(true);
  });
});
