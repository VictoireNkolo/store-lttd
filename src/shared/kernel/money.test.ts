import { describe, expect, it } from "vitest";
import { InvalidAmount, fcfa, formatPrice, roundToNearest } from "./money";

describe("formatPrice", () => {
  it("formats FCFA with a narrow no-break space for thousands and a no-break space before the currency", () => {
    expect(formatPrice(fcfa(12000))).toBe("12 000 FCFA");
  });

  it("formats amounts below one thousand and millions", () => {
    expect(formatPrice(fcfa(900))).toBe("900 FCFA");
    expect(formatPrice(fcfa(1250000))).toBe("1 250 000 FCFA");
  });
});

describe("fcfa", () => {
  it("rejects negative or decimal amounts", () => {
    expect(() => fcfa(-1)).toThrow(InvalidAmount);
    expect(() => fcfa(10.5)).toThrow(InvalidAmount);
  });
});

describe("roundToNearest", () => {
  it("rounds to the nearest 100 FCFA", () => {
    expect(roundToNearest(8449, 100)).toBe(8400);
    expect(roundToNearest(8450, 100)).toBe(8500);
  });
});
