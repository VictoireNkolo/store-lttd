import { describe, expect, it } from "vitest";
import { SETTINGS_SCHEMAS } from "./home-schemas";

describe("featured settings schema", () => {
  it("[D7] has no automatic best-seller mode: a posted mode is dropped, the selection stays manual", () => {
    const parsed = SETTINGS_SCHEMAS.featured.parse({ newDays: "30", itemCount: "4", bestSellerMode: "automatic", bestSellerDays: "90" });

    expect(parsed).toEqual({ newDays: 30, itemCount: 4 });
  });
});
