import { describe, expect, it } from "vitest";
import { listHref, nextSort, parseSort } from "./list-params";

const FIELDS = ["name", "price"] as const;
const fallback = { field: "name", direction: "asc" } as const;

describe("list parameters [BO-03.2]", () => {
  it("reads a sort from the address", () => {
    expect(parseSort({ tri: "price", sens: "desc" }, FIELDS, fallback)).toEqual({ field: "price", direction: "desc" });
    expect(parseSort({ tri: "price" }, FIELDS, fallback)).toEqual({ field: "price", direction: "asc" });
  });

  it("falls back to the default sort for an unknown column", () => {
    expect(parseSort({ tri: "passwordHash", sens: "desc" }, FIELDS, fallback)).toEqual(fallback);
    expect(parseSort({}, FIELDS, fallback)).toEqual(fallback);
  });

  it("builds the address of the same list with a changed filter and back on page 1", () => {
    expect(listHref("/admin/produits", { statut: "draft", page: "3" }, { categorie: "c-1" })).toBe("/admin/produits?statut=draft&categorie=c-1");
  });

  it("removes a parameter", () => {
    expect(listHref("/admin/produits", { statut: "draft", q: "hoodie" }, { statut: undefined })).toBe("/admin/produits?q=hoodie");
    expect(listHref("/admin/produits", { statut: "draft" }, { statut: undefined })).toBe("/admin/produits");
  });

  it("keeps the page when only the page changes", () => {
    expect(listHref("/admin/produits", { q: "a" }, { page: "2" })).toBe("/admin/produits?q=a&page=2");
    expect(listHref("/admin/produits", { q: "a", page: "2" }, { page: "1" })).toBe("/admin/produits?q=a");
  });

  it("sorts ascending first, then descending, on a column", () => {
    expect(nextSort(fallback, "price")).toEqual({ field: "price", direction: "asc" });
    expect(nextSort(fallback, "name")).toEqual({ field: "name", direction: "desc" });
    expect(nextSort({ field: "name", direction: "desc" }, "name")).toEqual({ field: "name", direction: "asc" });
  });
});
