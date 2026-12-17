import { describe, expect, it } from "vitest";
import { contentShareCardPath, productShareCardPath, shareCardKindOf, shareCardPath, shareCardVersion, splitCardName, type ShareCardContent } from "./share-card";

describe("generated share card [FO-08.3]", () => {
  it("builds a public address that changes whenever the card changes, so that a stale card is never reused", () => {
    const before = shareCardPath("hoodie-les-horloges", ["Hoodie Les Horloges", "15000", "media-1:2"]);
    const same = shareCardPath("hoodie-les-horloges", ["Hoodie Les Horloges", "15000", "media-1:2"]);
    const repriced = shareCardPath("hoodie-les-horloges", ["Hoodie Les Horloges", "12000", "media-1:2"]);
    const newPhoto = shareCardPath("hoodie-les-horloges", ["Hoodie Les Horloges", "15000", "media-1:3"]);

    expect(before).toMatch(/^\/partage\/produit\/hoodie-les-horloges\?v=[0-9a-z]+$/);
    expect(same).toBe(before);
    expect(new Set([before, repriced, newPhoto]).size).toBe(3);
  });

  it("[FO-08.3] follows the displayed price and the main photo of the product", () => {
    const product = { slug: "hoodie", name: "Hoodie", price: { displayPrice: 15000 }, colors: [{ images: [{ id: "m1", revision: 1 }] }] };
    const sale = { ...product, price: { displayPrice: 12000 } };
    const noPhoto = { ...product, colors: [] };

    expect(productShareCardPath(product)).toBe(productShareCardPath({ ...product }));
    expect(productShareCardPath(sale)).not.toBe(productShareCardPath(product));
    expect(productShareCardPath(noPhoto)).toMatch(/^\/partage\/produit\/hoodie\?v=/);
    expect(productShareCardPath(noPhoto)).not.toBe(productShareCardPath(product));
  });

  it("[FO-08.3] gives a category, a series, a brand, a page and a campaign without share image a versioned card address (decision of 17 Dec 2026)", () => {
    const series: ShareCardContent = { kind: "series", key: "les-horloges", title: "Les Horloges", highlight: "", photo: { id: "m1", revision: 1 } };

    expect(contentShareCardPath(series)).toMatch(/^\/partage\/serie\/les-horloges\?v=[0-9a-z]+$/);
    expect(contentShareCardPath({ ...series, kind: "category", key: "public/hommes" })).toMatch(/^\/partage\/categorie\/public\/hommes\?v=/);
    expect(contentShareCardPath({ ...series, kind: "brand", key: "ltdd" })).toMatch(/^\/partage\/marque\/ltdd\?v=/);
    expect(contentShareCardPath({ ...series, kind: "page", key: "notre-histoire" })).toMatch(/^\/partage\/page\/notre-histoire\?v=/);
    expect(contentShareCardPath({ ...series, kind: "campaign", key: "soldes-fin-annee", highlight: "-30 %" })).toMatch(/^\/partage\/soldes\/soldes-fin-annee\?v=/);
  });

  it("[FO-08.3] changes the address of a content card with its title, its highlight or its photo", () => {
    const campaign: ShareCardContent = { kind: "campaign", key: "soldes", title: "Soldes", highlight: "-30 %", photo: { id: "m1", revision: 1 } };
    const versions = [
      campaign,
      { ...campaign, title: "Grandes soldes" },
      { ...campaign, highlight: "-40 %" },
      { ...campaign, photo: { id: "m1", revision: 2 } },
      { ...campaign, photo: null },
    ].map(contentShareCardPath);

    expect(new Set(versions).size).toBe(5);
    expect(contentShareCardPath({ ...campaign })).toBe(versions[0]);
  });

  it("reads the kind of a card from its public address segment, and nothing else", () => {
    expect(["categorie", "serie", "marque", "page", "soldes"].map(shareCardKindOf)).toEqual(["category", "series", "brand", "page", "campaign"]);
    expect(shareCardKindOf("produit")).toBeNull();
    expect(shareCardKindOf("constructor")).toBeNull();
  });

  it("derives a version from the parts without mixing neighbours", () => {
    expect(shareCardVersion(["ab", "c"])).not.toBe(shareCardVersion(["a", "bc"]));
  });

  it("shortens a long name at a word, never past the room of the card", () => {
    expect(splitCardName("Hoodie Les Horloges", 40)).toBe("Hoodie Les Horloges");
    const long = splitCardName("Ensemble streetwear édition limitée Le Temps De Dieu collection", 40);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.endsWith("…")).toBe(true);
    expect(long).not.toContain("collect");
  });
});
