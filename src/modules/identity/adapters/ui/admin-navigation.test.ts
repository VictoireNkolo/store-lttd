import { describe, expect, it } from "vitest";
import type { AdminActor } from "../../application/admin-actor";
import { DEFAULT_ROLE_PERMISSIONS, type SystemRoleCode } from "../../application/permissions";
import { ADMIN_NAVIGATION, visibleNavigation, type AdminNavGroup } from "./admin-navigation";

function actor(role: SystemRoleCode): AdminActor {
  return { userId: "u", name: "Awa", email: "a@ltdd.cm", roleCode: role, roleName: role, permissions: DEFAULT_ROLE_PERMISSIONS[role], mustChangePassword: false };
}

const ALL_AVAILABLE: AdminNavGroup[] = ADMIN_NAVIGATION.map((group) => ({
  ...group,
  items: group.items.map((item) => ({ ...item, available: true })),
}));

describe("visibleNavigation", () => {
  it("[BO-03.1] keeps the CDC 14.1 group order", () => {
    expect(ADMIN_NAVIGATION.map((group) => group.id)).toEqual(["overview", "catalog", "marketing", "content", "social", "orders", "settings"]);
  });

  it("[BO-02.1] shows the Super administrator every module", () => {
    const ids = visibleNavigation(actor("SUPER_ADMIN"), ALL_AVAILABLE).flatMap((group) => group.items.map((item) => item.id));

    expect(ids).toHaveLength(ALL_AVAILABLE.flatMap((group) => group.items).length);
  });

  it("[BO-02.1] hides modules and empty groups the order manager cannot read", () => {
    const groups = visibleNavigation(actor("ORDER_MANAGER"), ALL_AVAILABLE);

    expect(groups.map((group) => group.id)).toEqual(["overview", "catalog", "content", "orders"]);
    expect(groups.find((group) => group.id === "content")?.items.map((item) => item.id)).toEqual(["media"]);
  });

  it("hides the screens that are not built yet", () => {
    const ids = visibleNavigation(actor("SUPER_ADMIN")).flatMap((group) => group.items.map((item) => item.id));

    expect(ids).toEqual(ADMIN_NAVIGATION.flatMap((group) => group.items).filter((item) => item.available).map((item) => item.id));
  });
});
