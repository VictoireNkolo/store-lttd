import { describe, expect, it } from "vitest";
import { moveBy, moveTo, sameOrder } from "./sortable-order";

describe("sortable order [BO-03.2]", () => {
  it("moves an item one place down", () => {
    expect(moveBy(["a", "b", "c"], "a", 1)).toEqual(["b", "a", "c"]);
  });

  it("moves an item one place up", () => {
    expect(moveBy(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"]);
  });

  it("keeps the list when the first item goes up or the last goes down", () => {
    expect(moveBy(["a", "b"], "a", -1)).toEqual(["a", "b"]);
    expect(moveBy(["a", "b"], "b", 1)).toEqual(["a", "b"]);
  });

  it("moves an item to an index", () => {
    expect(moveTo(["a", "b", "c", "d"], "d", 1)).toEqual(["a", "d", "b", "c"]);
  });

  it("ignores an unknown item", () => {
    expect(moveTo(["a", "b"], "z", 0)).toEqual(["a", "b"]);
  });

  it("compares two orders", () => {
    expect(sameOrder(["a", "b"], ["a", "b"])).toBe(true);
    expect(sameOrder(["a", "b"], ["b", "a"])).toBe(false);
  });
});
