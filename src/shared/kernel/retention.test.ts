import { describe, expect, it } from "vitest";
import { daysBefore, monthsBefore } from "./retention";

describe("retention dates", () => {
  it("goes back by calendar months and clamps the day to the target month", () => {
    expect(monthsBefore(new Date("2026-12-15T10:00:00Z"), 36).toISOString()).toBe("2023-12-15T10:00:00.000Z");
    expect(monthsBefore(new Date("2026-05-31T00:00:00Z"), 3).toISOString()).toBe("2026-02-28T00:00:00.000Z");
    expect(monthsBefore(new Date("2026-03-15T00:00:00Z"), 12).toISOString()).toBe("2025-03-15T00:00:00.000Z");
  });

  it("goes back by days", () => {
    expect(daysBefore(new Date("2026-12-15T00:00:00Z"), 30).toISOString()).toBe("2026-11-15T00:00:00.000Z");
  });
});
