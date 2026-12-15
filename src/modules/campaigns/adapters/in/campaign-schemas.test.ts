import { describe, expect, it } from "vitest";
import { campaignFormValues, FIXED_PRICE_PREFIX } from "./campaign-schemas";

describe("campaign form values", () => {
  it("[BO-06.1] reads the fixed prices typed per product and per variant, an empty field leaving the item undiscounted", () => {
    const data = new FormData();
    data.set(`${FIXED_PRICE_PREFIX}product-1`, "8000");
    data.set(`${FIXED_PRICE_PREFIX}variant-1`, "6500");
    data.set(`${FIXED_PRICE_PREFIX}variant-2`, " ");

    expect(campaignFormValues(data).fixedPrices).toEqual({ "product-1": 8_000, "variant-1": 6_500 });
  });
});
