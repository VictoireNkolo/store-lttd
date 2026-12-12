import { describe, expect, it } from "vitest";
import { fromDoualaInput, toDoualaInput } from "./douala-time";

describe("Douala date-time inputs", () => {
  it("reads a local Douala time as UTC+1 and writes it back", () => {
    const date = fromDoualaInput("2026-12-31T23:59");
    expect(date?.toISOString()).toBe("2026-12-31T22:59:00.000Z");
    expect(date ? toDoualaInput(date) : null).toBe("2026-12-31T23:59");
  });

  it("refuses anything else", () => {
    expect(fromDoualaInput("31/12/2026 23:59")).toBeNull();
    expect(fromDoualaInput("2026-13-45T25:99")).toBeNull();
  });
});
