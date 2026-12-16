import { describe, expect, it } from "vitest";
import { hasSameMembers, sortItems } from "./sorting";

type Row = { name: string; rank: number | null; at: Date };
const rows: Row[] = [
  { name: "élan", rank: 2, at: new Date("2026-12-02") },
  { name: "Zèbre", rank: null, at: new Date("2026-12-01") },
  { name: "abri", rank: 1, at: new Date("2026-12-03") },
  { name: "Abri", rank: 1, at: new Date("2026-12-04") },
];
const keys = { name: (row: Row) => row.name, rank: (row: Row) => row.rank, at: (row: Row) => row.at };

describe("sorting of a list [BO-03.2]", () => {
  it("sorts text without regard to case or accents, in French order", () => {
    expect(sortItems(rows, { field: "name", direction: "asc" }, keys).map((row) => row.name)).toEqual(["abri", "Abri", "élan", "Zèbre"]);
    expect(sortItems(rows, { field: "name", direction: "desc" }, keys).map((row) => row.name)).toEqual(["Zèbre", "élan", "abri", "Abri"]);
  });

  it("sorts dates and numbers", () => {
    expect(sortItems(rows, { field: "at", direction: "desc" }, keys).map((row) => row.name)).toEqual(["Abri", "abri", "élan", "Zèbre"]);
  });

  it("puts empty values last in both directions and keeps the original order of equal values", () => {
    expect(sortItems(rows, { field: "rank", direction: "asc" }, keys).map((row) => row.name)).toEqual(["abri", "Abri", "élan", "Zèbre"]);
    expect(sortItems(rows, { field: "rank", direction: "desc" }, keys).map((row) => row.name)).toEqual(["élan", "abri", "Abri", "Zèbre"]);
  });

describe("new order of a list [BO-03.2]", () => {
  it("accepts every item once, in any order, and nothing else", () => {
    expect(hasSameMembers(["a", "b", "c"], ["c", "a", "b"])).toBe(true);
    expect(hasSameMembers(["a", "b", "c"], ["a", "b"])).toBe(false);
    expect(hasSameMembers(["a", "b", "c"], ["a", "b", "b"])).toBe(false);
    expect(hasSameMembers(["a", "b", "c"], ["a", "b", "x"])).toBe(false);
  });
});
});
