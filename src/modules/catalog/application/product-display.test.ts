import { describe, expect, it } from "vitest";
import { badgesFor, bestSellerIds, colorState, isNewProduct, isOrderable, orderSizes, stockState } from "./product-display";
import type { StoreIndexEntry } from "./storefront-types";

const entry = (overrides: Partial<StoreIndexEntry> = {}): StoreIndexEntry => ({
  id: "p1",
  ref: "R1",
  slug: "p1",
  name: "P1",
  shortDescription: "",
  brand: { id: "b", slug: "ltdd", name: "LTDD" },
  series: null,
  categories: {},
  availability: "available",
  newOverride: "auto",
  bestSeller: false,
  staffPick: false,
  staffPickPosition: null,
  lowStockThreshold: null,
  addedAt: new Date("2026-11-20"),
  position: 0,
  colors: [],
  sizeChartSizes: [],
  variants: [{ id: "v1", colorId: "c1", size: "M", stock: 4, price: null }],
  ...overrides,
});

describe("product display rules", () => {
  it("[FO-04.2] flags the last pieces when the stock is at or under the threshold", () => {
    expect(stockState(0, 2)).toBe("out");
    expect(stockState(2, 2)).toBe("low");
    expect(stockState(3, 2)).toBe("in");
  });

  it("[FO-04.2] strikes a color out only when every size is sold out", () => {
    const variants = [
      { id: "a", colorId: "c1", size: "S", stock: 0, price: null },
      { id: "b", colorId: "c1", size: "M", stock: 0, price: null },
      { id: "c", colorId: "c2", size: "M", stock: 1, price: null },
    ];

    expect(colorState(variants, "c1", 2)).toBe("out");
    expect(colorState(variants, "c2", 2)).toBe("low");
  });

  it("is new within the configured number of days, unless forced", () => {
    const now = new Date("2026-12-12");

    expect(isNewProduct(entry(), now, 30)).toBe(true);
    expect(isNewProduct(entry({ addedAt: new Date("2026-01-01") }), now, 30)).toBe(false);
    expect(isNewProduct(entry({ addedAt: new Date("2026-01-01"), newOverride: "yes" }), now, 30)).toBe(true);
    expect(isNewProduct(entry({ newOverride: "no" }), now, 30)).toBe(false);
  });

  it("[FO-03.5] gives a coming-soon product its badge and a sold-out product its own", () => {
    expect(badgesFor(entry({ availability: "comingSoon" }), { isNew: false, isBestSeller: false })).toEqual(["comingSoon"]);
    expect(badgesFor(entry({ variants: [{ id: "v", colorId: "c", size: "M", stock: 0, price: null }] }), { isNew: false, isBestSeller: false })).toEqual(["soldOut"]);
    expect(badgesFor(entry({ staffPick: true }), { isNew: true, isBestSeller: true })).toEqual(["new", "staffPick", "bestSeller"]);
  });

  it("only an available product with stock can be ordered", () => {
    expect(isOrderable(entry())).toBe(true);
    expect(isOrderable(entry({ availability: "comingSoon" }))).toBe(false);
  });

  it("[D7] uses the manual flag, or the order ranking in automatic mode with a fallback", () => {
    const entries = [entry({ id: "a", bestSeller: true }), entry({ id: "b" })];

    expect([...bestSellerIds(entries, "manual", ["b"])]).toEqual(["a"]);
    expect([...bestSellerIds(entries, "automatic", ["b"])]).toEqual(["b"]);
    expect([...bestSellerIds(entries, "automatic", [])]).toEqual(["a"]);
  });

  it("orders sizes like the grid of the product", () => {
    expect(orderSizes(["XL", "S", "M", "S"], ["XS", "S", "M", "L", "XL"])).toEqual(["S", "M", "XL"]);
  });
});
