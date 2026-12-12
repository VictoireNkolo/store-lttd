import { describe, expect, it } from "vitest";
import { safeAdminRedirect } from "./safe-redirect";

describe("safeAdminRedirect", () => {
  it.each([
    ["/admin/produits", "/admin/produits"],
    ["/admin/commandes?statut=submitted", "/admin/commandes?statut=submitted"],
    ["/admin", "/admin"],
  ])("keeps the admin path %s", (next, expected) => {
    expect(safeAdminRedirect(next)).toBe(expected);
  });

  it.each([
    [null],
    [""],
    ["https://evil.example/admin"],
    ["//evil.example/admin"],
    ["/administrateur-malveillant"],
    ["/store"],
    ["/admin\\..\\evil"],
    ["/admin/connexion?next=/admin"],
  ])("falls back to the dashboard for %s", (next) => {
    expect(safeAdminRedirect(next)).toBe("/admin");
  });
});
