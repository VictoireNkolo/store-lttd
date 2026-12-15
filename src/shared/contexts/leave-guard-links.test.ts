import { describe, expect, it } from "vitest";
import { internalNavigationTarget } from "./leave-guard-links";

const base = { target: "", download: false, modifiers: false, button: 0, origin: "https://ltdd.test", current: "https://ltdd.test/admin/produits/1" };

describe("internalNavigationTarget [BO-03.3]", () => {
  it("intercepts a link to another admin screen", () => {
    expect(internalNavigationTarget({ ...base, href: "https://ltdd.test/admin/commandes?etat=tous" })).toBe("/admin/commandes?etat=tous");
  });

  it("lets a new-tab, download, modified or secondary click through", () => {
    expect(internalNavigationTarget({ ...base, href: "https://ltdd.test/admin", target: "_blank" })).toBeNull();
    expect(internalNavigationTarget({ ...base, href: "https://ltdd.test/admin", download: true })).toBeNull();
    expect(internalNavigationTarget({ ...base, href: "https://ltdd.test/admin", modifiers: true })).toBeNull();
    expect(internalNavigationTarget({ ...base, href: "https://ltdd.test/admin", button: 1 })).toBeNull();
  });

  it("lets a link to another site through", () => {
    expect(internalNavigationTarget({ ...base, href: "https://wa.me/237679175746" })).toBeNull();
  });

  it("lets an anchor of the same page through", () => {
    expect(internalNavigationTarget({ ...base, href: "https://ltdd.test/admin/produits/1#prix" })).toBeNull();
  });
});
