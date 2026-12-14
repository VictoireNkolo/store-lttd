import { describe, expect, it } from "vitest";
import { normalizeSearchTerm, searchTermKey } from "./popular-searches";

describe("popular search terms", () => {
  it("[BO-07.8] trims and collapses inner whitespace", () => {
    expect(normalizeSearchTerm("  T-shirt   bandeau \t")).toBe("T-shirt bandeau");
  });

  it("[BO-07.8] builds a key that ignores case, accents and spacing", () => {
    expect(searchTermKey("Casquette  TRICOLORE")).toBe(searchTermKey("casquette tricolore"));
    expect(searchTermKey("Écharpe")).toBe(searchTermKey("echarpe"));
    expect(searchTermKey("Hoodie")).not.toBe(searchTermKey("Hoodies"));
  });
});
