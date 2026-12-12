import { describe, expect, it } from "vitest";
import { campaignStatus, type PricingRule } from "./campaign";
import { computeDisplayPrice, type PricedItem } from "./display-price";

const NOW = new Date("2026-12-12T10:00:00+01:00");

function aRule(overrides: Partial<PricingRule> = {}): PricingRule {
  return {
    id: "c1",
    name: "Soldes",
    badgeLabel: "-30 %",
    startsAt: new Date("2026-12-01T00:00:00+01:00"),
    endsAt: new Date("2026-12-31T23:59:59+01:00"),
    enabled: true,
    priority: 0,
    discountType: "percentage",
    value: 30,
    scope: "all",
    targetIds: [],
    excludedProductIds: [],
    fixedPrices: {},
    ...overrides,
  };
}

function anItem(overrides: Partial<PricedItem> = {}): PricedItem {
  return { productId: "p1", variantId: "v1", referencePrice: 10_000, categoryIds: ["cat-men"], brandId: "ltdd", seriesId: "bandeau", ...overrides };
}

describe("computeDisplayPrice (docs/commun/02 §6)", () => {
  it("keeps the reference price without any campaign", () => {
    expect(computeDisplayPrice(anItem(), [], NOW)).toEqual({ referencePrice: 10_000, displayPrice: 10_000, rule: null });
  });

  it("applies a percentage rounded to 100 FCFA", () => {
    const result = computeDisplayPrice(anItem({ referencePrice: 7_450 }), [aRule({ value: 30 })], NOW);
    // 7 450 × 0.7 = 5 215 → 5 200
    expect(result.displayPrice).toBe(5_200);
    expect(result.rule?.id).toBe("c1");
  });

  it("rounds half up to the next hundred", () => {
    // 7 500 × 0.7 = 5 250 → 5 300
    expect(computeDisplayPrice(anItem({ referencePrice: 7_500 }), [aRule({ value: 30 })], NOW).displayPrice).toBe(5_300);
  });

  it("subtracts an amount without going below 0", () => {
    expect(computeDisplayPrice(anItem(), [aRule({ discountType: "amount", value: 2_500 })], NOW).displayPrice).toBe(7_500);
    expect(computeDisplayPrice(anItem(), [aRule({ discountType: "amount", value: 15_000 })], NOW).displayPrice).toBe(0);
  });

  it("uses the fixed price of the variant before the fixed price of its product", () => {
    const rule = aRule({ discountType: "fixedPrice", fixedPrices: { p1: 8_000, v1: 6_500 } });
    expect(computeDisplayPrice(anItem(), [rule], NOW).displayPrice).toBe(6_500);
    expect(computeDisplayPrice(anItem({ variantId: "v2" }), [rule], NOW).displayPrice).toBe(8_000);
  });

  it("ignores a fixed-price campaign for an item without a fixed price", () => {
    const rule = aRule({ discountType: "fixedPrice", fixedPrices: { other: 1_000 } });
    expect(computeDisplayPrice(anItem(), [rule], NOW).rule).toBeNull();
  });

  it("never raises the price with a fixed price above the reference price", () => {
    const rule = aRule({ discountType: "fixedPrice", fixedPrices: { p1: 12_000 } });
    expect(computeDisplayPrice(anItem(), [rule], NOW)).toMatchObject({ displayPrice: 10_000, rule: null });
  });

  it("uses the variant price as the reference when it exists (the caller passes it)", () => {
    expect(computeDisplayPrice(anItem({ referencePrice: 12_000 }), [aRule({ value: 50 })], NOW)).toMatchObject({ referencePrice: 12_000, displayPrice: 6_000 });
  });

  it.each([
    ["categories", ["cat-men"]],
    ["brands", ["ltdd"]],
    ["series", ["bandeau"]],
    ["products", ["p1"]],
    ["variants", ["v1"]],
  ] as const)("applies a campaign scoped by %s to a matching item", (scope, targetIds) => {
    expect(computeDisplayPrice(anItem(), [aRule({ scope, targetIds })], NOW).displayPrice).toBe(7_000);
  });

  it.each([
    ["categories", ["cat-women"]],
    ["brands", ["other"]],
    ["series", ["horloges"]],
    ["products", ["p2"]],
    ["variants", ["v2"]],
  ] as const)("does not apply a campaign scoped by %s to another item", (scope, targetIds) => {
    expect(computeDisplayPrice(anItem(), [aRule({ scope, targetIds })], NOW).rule).toBeNull();
  });

  it("does not apply a series campaign to a product without a series", () => {
    expect(computeDisplayPrice(anItem({ seriesId: null }), [aRule({ scope: "series", targetIds: ["bandeau"] })], NOW).rule).toBeNull();
  });

  it("[FO-05.3] never discounts an excluded product", () => {
    expect(computeDisplayPrice(anItem(), [aRule({ excludedProductIds: ["p1"] })], NOW)).toMatchObject({ displayPrice: 10_000, rule: null });
  });

  it("[FO-05.2] applies only the campaign with the highest priority", () => {
    const low = aRule({ id: "low", priority: 1, value: 50 });
    const high = aRule({ id: "high", priority: 5, value: 10 });
    expect(computeDisplayPrice(anItem(), [low, high], NOW)).toMatchObject({ displayPrice: 9_000, rule: { id: "high" } });
  });

  it("[FO-05.2] on equal priority, applies the campaign giving the lowest price", () => {
    const percent = aRule({ id: "percent", value: 20 });
    const amount = aRule({ id: "amount", discountType: "amount", value: 3_000 });
    expect(computeDisplayPrice(anItem(), [percent, amount], NOW)).toMatchObject({ displayPrice: 7_000, rule: { id: "amount" } });
  });

  it("applies a single discount: two campaigns never add up", () => {
    const a = aRule({ id: "a", value: 30 });
    const b = aRule({ id: "b", value: 30 });
    expect(computeDisplayPrice(anItem(), [a, b], NOW).displayPrice).toBe(7_000);
  });

  it("an excluded higher-priority campaign lets the next one apply", () => {
    const high = aRule({ id: "high", priority: 9, excludedProductIds: ["p1"] });
    const low = aRule({ id: "low", priority: 1, value: 10 });
    expect(computeDisplayPrice(anItem(), [high, low], NOW).rule?.id).toBe("low");
  });

  it("[FO-05.1] applies from the start time and stops after the end time (bounds included, Africa/Douala)", () => {
    const rule = aRule({ startsAt: new Date("2026-12-12T10:00:00+01:00"), endsAt: new Date("2026-12-12T18:00:00+01:00") });
    expect(computeDisplayPrice(anItem(), [rule], new Date("2026-12-12T09:59:59+01:00")).rule).toBeNull();
    expect(computeDisplayPrice(anItem(), [rule], new Date("2026-12-12T10:00:00+01:00")).rule?.id).toBe("c1");
    expect(computeDisplayPrice(anItem(), [rule], new Date("2026-12-12T18:00:00+01:00")).rule?.id).toBe("c1");
    expect(computeDisplayPrice(anItem(), [rule], new Date("2026-12-12T18:00:01+01:00")).rule).toBeNull();
  });

  it("never applies a disabled campaign", () => {
    expect(computeDisplayPrice(anItem(), [aRule({ enabled: false })], NOW).rule).toBeNull();
  });
});

describe("campaignStatus", () => {
  const period = { startsAt: new Date("2026-12-10T00:00:00+01:00"), endsAt: new Date("2026-12-20T00:00:00+01:00") };

  it("is computed from the switch and the period", () => {
    expect(campaignStatus({ ...period, enabled: false }, NOW)).toBe("disabled");
    expect(campaignStatus({ ...period, enabled: true }, new Date("2026-12-09T23:59:59+01:00"))).toBe("scheduled");
    expect(campaignStatus({ ...period, enabled: true }, NOW)).toBe("active");
    expect(campaignStatus({ ...period, enabled: true }, new Date("2026-12-20T00:00:01+01:00"))).toBe("ended");
  });
});
