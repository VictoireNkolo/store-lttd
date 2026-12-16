import { describe, expect, it } from "vitest";
import { parseAuditFilters, parseAuditSort, toAuditRequest } from "./audit-filters";

describe("[BO-10.5] journal filters from the query string", () => {
  it("reads the user, module, action, period and search, and trims them", () => {
    const filters = parseAuditFilters({ q: " whatsapp ", user: "u1", module: "settings", action: "settings.updated", from: "2026-12-01", to: "2026-12-12", page: "3" });

    expect(filters).toEqual({ q: "whatsapp", user: "u1", module: "settings", action: "settings.updated", from: "2026-12-01", to: "2026-12-12", page: 3 });
    expect(toAuditRequest(filters)).toEqual({
      search: "whatsapp",
      userId: "u1",
      module: "settings",
      action: "settings.updated",
      from: "2026-12-01",
      to: "2026-12-12",
    });
  });

  it("treats empty fields as absent, as a submitted form sends them", () => {
    const filters = parseAuditFilters({ q: "", user: "", module: "", action: "", from: "", to: "" });

    expect(toAuditRequest(filters)).toEqual({ search: undefined, userId: undefined, module: undefined, action: undefined, from: undefined, to: undefined });
    expect(filters.page).toBe(1);
  });

  it("falls back to the first page for a page that is not a positive number", () => {
    expect(parseAuditFilters({ page: "0" }).page).toBe(1);
    expect(parseAuditFilters({ page: "-4" }).page).toBe(1);
    expect(parseAuditFilters({ page: "abc" }).page).toBe(1);
  });

  it("keeps the first value when a parameter is repeated, and ignores unknown parameters", () => {
    const filters = parseAuditFilters({ module: ["auth", "settings"], unknown: "x" });

    expect(filters.module).toBe("auth");
  });

  it("falls back to no filter when a value is oversized", () => {
    expect(parseAuditFilters({ q: "x".repeat(500) })).toEqual({ page: 1 });
  });

  it("[BO-03.2] reads the sort from the address and ignores a column that is not listed", () => {
    expect(parseAuditSort({ tri: "module", sens: "asc" })).toEqual({ field: "module", direction: "asc" });
    expect(parseAuditSort({ tri: "ip", sens: "asc" })).toEqual({ field: "date", direction: "desc" });
  });
});
