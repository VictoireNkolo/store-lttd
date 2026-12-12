import { describe, expect, it } from "vitest";
import { applyLock, countActiveFilters, parseStoreQuery, toSearchParams } from "./store-query";

const TYPES = ["public", "article"];

describe("store query in the URL", () => {
  it("[FO-03.3] reads every filter of the documented URL", () => {
    const query = parseStoreQuery(
      { public: "hommes,femmes", article: "t-shirts", serie: "bandeau", taille: "M", couleur: "noir", prix: "0-15000", stock: "1", promo: "1", tri: "prix-asc", q: "hoodie" },
      TYPES,
    );

    expect(query).toMatchObject({
      categories: { public: ["hommes", "femmes"], article: ["t-shirts"] },
      series: ["bandeau"],
      sizes: ["M"],
      colors: ["noir"],
      priceMin: 0,
      priceMax: 15_000,
      inStock: true,
      onSale: true,
      sort: "price-asc",
      search: "hoodie",
      page: 1,
    });
  });

  it("[FO-03.3] writes back the same URL: reloading or sharing restores the result", () => {
    const params = { public: "hommes,femmes", article: "t-shirts", serie: "bandeau", prix: "0-15000", stock: "1", tri: "prix-asc", q: "hoodie", page: "2" };

    const written = toSearchParams(parseStoreQuery(params, TYPES));

    expect(Object.fromEntries(written)).toEqual(params);
  });

  it("keeps a category type created in the admin as a filter, without development [FO-03.2]", () => {
    const query = parseStoreQuery({ occasion: "mariage" }, [...TYPES, "occasion"]);

    expect(query.categories).toEqual({ occasion: ["mariage"] });
  });

  it("ignores unknown or malformed values instead of failing", () => {
    const query = parseStoreQuery({ tri: "drop table", prix: "abc-12x", page: "-3", unknown: "x", public: ["a", "b"] }, TYPES);

    expect(query).toMatchObject({ sort: null, priceMin: null, priceMax: null, page: 1 });
    expect(query.categories).toEqual({ public: ["a"] });
  });

  it("accepts an open price range", () => {
    expect(parseStoreQuery({ prix: "-15000" }, TYPES)).toMatchObject({ priceMin: null, priceMax: 15_000 });
    expect(parseStoreQuery({ prix: "5000-" }, TYPES)).toMatchObject({ priceMin: 5_000, priceMax: null });
  });

  it("counts the active filters for the mobile button", () => {
    expect(countActiveFilters(parseStoreQuery({ public: "hommes,femmes", stock: "1", prix: "0-100" }, TYPES))).toBe(4);
  });

  it("imposes the locked filter of a category, series or brand page", () => {
    const base = parseStoreQuery({ public: "femmes" }, TYPES);

    expect(applyLock(base, { kind: "category", typeSlug: "public", slug: "hommes" }).categories.public).toEqual(["hommes"]);
    expect(applyLock(base, { kind: "series", slug: "bandeau" }).series).toEqual(["bandeau"]);
    expect(applyLock(base, { kind: "brand", slug: "ltdd" }).brands).toEqual(["ltdd"]);
  });
});
