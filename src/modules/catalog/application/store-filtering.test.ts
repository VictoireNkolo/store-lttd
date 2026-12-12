import { describe, expect, it } from "vitest";
import { applyFilters, facetCounts, pageSlice, sortCandidates, type StoreCandidate } from "./store-filtering";
import type { FilterDefinitions, StoreFilters, StoreIndexEntry } from "./storefront-types";

const NO_FILTERS: StoreFilters = { categories: {}, brands: [], series: [], sizes: [], colors: [], priceMin: null, priceMax: null, inStock: false, onSale: false, selection: null };

function candidate(slug: string, overrides: Omit<Partial<StoreCandidate>, "entry"> & { entry?: Partial<StoreIndexEntry> } = {}): StoreCandidate {
  const { entry: entryOverrides, ...rest } = overrides;
  const entry: StoreIndexEntry = {
    id: slug,
    ref: slug.toUpperCase(),
    slug,
    name: slug,
    shortDescription: "",
    brand: { id: "b", slug: "ltdd", name: "LTDD" },
    series: null,
    categories: { public: ["hommes"], article: ["t-shirts"] },
    availability: "available",
    newOverride: "auto",
    bestSeller: false,
    staffPick: false,
    staffPickPosition: null,
    lowStockThreshold: null,
    addedAt: new Date("2026-11-01"),
    position: 0,
    colors: [{ id: "c1", code: "noir", name: "Noir", hex: "#000", mediaIds: [] }],
    sizeChartSizes: ["S", "M", "L"],
    variants: [{ id: `${slug}-m`, colorId: "c1", size: "M", stock: 5, price: null }],
    ...entryOverrides,
  };
  return { entry, displayPrice: 10_000, onSale: false, inStock: true, isNew: false, isBestSeller: false, relevance: 0, ...rest };
}

const definitions: FilterDefinitions = {
  types: [
    { slug: "public", name: "Public", categories: [] },
    { slug: "article", name: "Article", categories: [] },
  ],
  brands: [],
  series: [],
};

describe("store filtering", () => {
  const catalog = [
    candidate("tee-homme", { displayPrice: 9_000 }),
    candidate("hoodie-femme", { displayPrice: 25_000, entry: { categories: { public: ["femmes"], article: ["hoodies"] } } }),
    candidate("hoodie-homme", { displayPrice: 27_000, onSale: true, entry: { categories: { public: ["hommes"], article: ["hoodies"] } } }),
  ];

  it("[FO-03.1] combines types with AND and the options of one type with OR", () => {
    const hoodies = applyFilters(catalog, { ...NO_FILTERS, categories: { article: ["hoodies"] } });
    const hoodiesForMen = applyFilters(catalog, { ...NO_FILTERS, categories: { article: ["hoodies"], public: ["hommes"] } });
    const menOrWomen = applyFilters(catalog, { ...NO_FILTERS, categories: { public: ["hommes", "femmes"] } });

    expect(hoodies.map((c) => c.entry.slug)).toEqual(["hoodie-femme", "hoodie-homme"]);
    expect(hoodiesForMen.map((c) => c.entry.slug)).toEqual(["hoodie-homme"]);
    expect(menOrWomen).toHaveLength(3);
  });

  it("[FO-03.1] filters by price, stock and promotion on the displayed price", () => {
    expect(applyFilters(catalog, { ...NO_FILTERS, priceMax: 10_000 }).map((c) => c.entry.slug)).toEqual(["tee-homme"]);
    expect(applyFilters(catalog, { ...NO_FILTERS, priceMin: 26_000 }).map((c) => c.entry.slug)).toEqual(["hoodie-homme"]);
    expect(applyFilters(catalog, { ...NO_FILTERS, onSale: true }).map((c) => c.entry.slug)).toEqual(["hoodie-homme"]);
    expect(applyFilters([candidate("sold-out", { inStock: false }), ...catalog], { ...NO_FILTERS, inStock: true })).toHaveLength(3);
  });

  it("[FO-03.1] filters by size and color", () => {
    const sized = candidate("sized", { entry: { variants: [{ id: "v", colorId: "c2", size: "XL", stock: 1, price: null }], colors: [{ id: "c2", code: "rouge", name: "Rouge", hex: "#f00", mediaIds: [] }] } });

    expect(applyFilters([...catalog, sized], { ...NO_FILTERS, sizes: ["XL"] }).map((c) => c.entry.slug)).toEqual(["sized"]);
    expect(applyFilters([...catalog, sized], { ...NO_FILTERS, colors: ["rouge"] }).map((c) => c.entry.slug)).toEqual(["sized"]);
  });

  it("[FO-03.1] counts each option given the other filters, not its own group", () => {
    const counts = facetCounts(catalog, { ...NO_FILTERS, categories: { article: ["hoodies"] } }, definitions);

    expect(counts.categories.public).toEqual({ femmes: 1, hommes: 1 });
    // The article group ignores its own selection: all three products still count there.
    expect(counts.categories.article).toEqual({ "t-shirts": 1, hoodies: 2 });
    expect(counts.onSale).toBe(1);
    expect(counts.priceBounds).toEqual({ min: 25_000, max: 27_000 });
  });

  it("sorts by displayed price and by novelty, newest first by default", () => {
    const older = candidate("older", { displayPrice: 5_000, entry: { addedAt: new Date("2026-01-01") } });
    const all = [older, ...catalog];

    expect(sortCandidates(all, "price-asc").map((c) => c.entry.slug)[0]).toBe("older");
    expect(sortCandidates(all, "price-desc").map((c) => c.entry.slug)[0]).toBe("hoodie-homme");
    expect(sortCandidates(all, "new").map((c) => c.entry.slug).at(-1)).toBe("older");
  });

  it("sorts by search relevance first", () => {
    const ranked = [candidate("low", { relevance: 1 }), candidate("high", { relevance: 5 })];

    expect(sortCandidates(ranked, "relevance").map((c) => c.entry.slug)).toEqual(["high", "low"]);
  });

  it("[FO-03] shows 12 items, then the next 12 per 'Voir plus'", () => {
    const items = Array.from({ length: 30 }, (_, index) => index);

    expect(pageSlice(items, 1)).toMatchObject({ hasMore: true });
    expect(pageSlice(items, 1).items).toHaveLength(12);
    expect(pageSlice(items, 2).items).toHaveLength(24);
    expect(pageSlice(items, 3)).toMatchObject({ hasMore: false });
    expect(pageSlice(items, 3).items).toHaveLength(30);
  });
});
