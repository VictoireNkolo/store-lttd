import { describe, expect, it } from "vitest";
import { formatMonthYear } from "./month-year";

describe("formatMonthYear", () => {
  it("[FO-02.1] gives the month and the year when the month is known", () => {
    expect(formatMonthYear({ year: 2020, month: 12 })).toBe("décembre 2020");
  });

  it("[FO-02.1] gives the year alone when the month is not known", () => {
    expect(formatMonthYear({ year: 2023, month: null })).toBe("2023");
  });
});
