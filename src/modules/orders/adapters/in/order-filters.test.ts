import { describe, expect, it } from "vitest";
import { parseOrderFilters } from "./order-filters";

describe("parseOrderFilters", () => {
  it("lists the orders to confirm by default", () => {
    expect(parseOrderFilters({})).toMatchObject({ status: "submitted", page: 1 });
    expect(parseOrderFilters({ etat: "tous" }).status).toBeNull();
    expect(parseOrderFilters({ etat: "confirmed" }).status).toBe("confirmed");
    expect(parseOrderFilters({ etat: "nimporte" }).status).toBe("submitted");
  });

  it("reads the period in Douala days, the amounts and the mode; ignores anything invalid", () => {
    const filter = parseOrderFilters({ du: "2026-12-01", au: "2026-12-02", min: "5000", max: "-1", mode: "pickup", page: "3" });
    expect(filter.from?.toISOString()).toBe("2026-11-30T23:00:00.000Z");
    expect(filter.to?.toISOString()).toBe("2026-12-02T23:00:00.000Z");
    expect(filter).toMatchObject({ minTotal: 5_000, maxTotal: undefined, mode: "pickup", page: 3 });
    expect(parseOrderFilters({ du: "01/12/2026", mode: "drone" })).toMatchObject({ from: undefined, mode: undefined });
  });
});
