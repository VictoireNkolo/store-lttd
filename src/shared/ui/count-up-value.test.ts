import { describe, expect, it } from "vitest";
import { COUNT_UP_DURATION_MS, countUpValue } from "./count-up-value";

describe("countUpValue [BO-04.1]", () => {
  it("starts at zero and lands exactly on the target", () => {
    expect(countUpValue(120, 0)).toBe(0);
    expect(countUpValue(120, COUNT_UP_DURATION_MS)).toBe(120);
    expect(countUpValue(120, COUNT_UP_DURATION_MS * 3)).toBe(120);
  });

  it("only goes up while the animation runs", () => {
    const values = [0, 100, 200, 400, 600, 799].map((elapsed) => countUpValue(250_000, elapsed));
    expect([...values].sort((left, right) => left - right)).toEqual(values);
    expect(values.every((value) => value >= 0 && value <= 250_000)).toBe(true);
  });

  it("shows a figure that is zero, negative or not a number as it is", () => {
    expect(countUpValue(0, 100)).toBe(0);
    expect(countUpValue(-5, 100)).toBe(-5);
    expect(countUpValue(Number.NaN, 100)).toBeNaN();
  });
});
