import { describe, expect, it } from "vitest";
import { productPath, productSlugFromPath } from "./modal-context";

describe("product addresses", () => {
  it("[FO-04.4] builds and reads the address of a product", () => {
    expect(productPath("hoodie-noir")).toBe("/store/produit/hoodie-noir");
    expect(productSlugFromPath("/store/produit/hoodie-noir")).toBe("hoodie-noir");
  });

  it("[FO-04.5] recognises that any other page is not a product modal", () => {
    expect(productSlugFromPath("/store")).toBeNull();
    expect(productSlugFromPath("/store/produit/")).toBeNull();
    expect(productSlugFromPath("/series/bandeau")).toBeNull();
  });

  it("does not fail on a malformed address", () => {
    expect(productSlugFromPath("/store/produit/%E0%A4%A")).toBeNull();
  });
});
