import { describe, expect, it } from "vitest";
import { reorderedIds } from "./ordering";

describe("reorderedIds", () => {
  it("swaps an item with its neighbour", () => {
    expect(reorderedIds(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"]);
    expect(reorderedIds(["a", "b", "c"], "b", "down")).toEqual(["a", "c", "b"]);
  });

  it("does nothing at the ends of the list or for an unknown item", () => {
    expect(reorderedIds(["a", "b"], "a", "up")).toBeNull();
    expect(reorderedIds(["a", "b"], "b", "down")).toBeNull();
    expect(reorderedIds(["a", "b"], "x", "up")).toBeNull();
  });
});
