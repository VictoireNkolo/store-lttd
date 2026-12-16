import { describe, expect, it } from "vitest";
import { productShareCardPath, shareCardPath, shareCardVersion, splitCardName } from "./share-card";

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
