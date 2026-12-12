import { describe, expect, it } from "vitest";
import { userAdminFixture } from "../testing/user-admin-fixture";
import { DEFAULT_ROLE_PERMISSIONS } from "./permissions";
import { InvalidRoleName, RoleLocked, RoleNameTaken, RoleNotFound, SuperAdminOnly } from "./user-admin-errors";

async function scene() {
  const fx = userAdminFixture();
  const sa = await fx.givenSuperAdmin();
  const shopAdmin = await fx.givenUser({ email: "ab@ltdd.cm", role: "SHOP_ADMIN" });
  return { fx, sa, shopAdmin };
}

describe("editing the permission matrix (BO-10 §2, Roles tab)", () => {
  it("saves the new permissions of a role and records them before and after", async () => {
    const { fx, sa } = await scene();

    await fx.saveRolePermissions.execute({
      actor: sa.actor,
      roleId: "role-EDITOR",
      permissions: { dashboard: "read", pages: "manage", orders: "read" },
      ip: "41.202.10.1",
    });

    expect((await fx.roles.findById("role-EDITOR"))?.permissions).toEqual({ dashboard: "read", pages: "manage", orders: "read" });
    expect(fx.auditLog.entries.at(-1)).toMatchObject({
      userId: sa.user.id,
      action: "roles.permissions_updated",
      module: "users",
      entityType: "Role",
      entityId: "role-EDITOR",
      before: DEFAULT_ROLE_PERMISSIONS.EDITOR,
      after: { dashboard: "read", pages: "manage", orders: "read" },
    });
  });

  it("applies at once to the users holding the role", async () => {
    const { fx, sa, shopAdmin } = await scene();

    await fx.saveRolePermissions.execute({ actor: sa.actor, roleId: "role-SHOP_ADMIN", permissions: { dashboard: "read" }, ip: null });

    const holder = await fx.users.findWithRoleById(shopAdmin.id);
    expect(holder?.role.permissions).toEqual({ dashboard: "read" });
  });

  it("drops unknown modules and empty levels instead of storing them", async () => {
    const { fx, sa } = await scene();

    await fx.saveRolePermissions.execute({
      actor: sa.actor,
      roleId: "role-EDITOR",
      permissions: { pages: "manage", nonsense: "manage", orders: null, home: "root" } as never,
      ip: null,
    });

    expect((await fx.roles.findById("role-EDITOR"))?.permissions).toEqual({ pages: "manage" });
  });

  it("locks the Super administrator role", async () => {
    const { fx, sa } = await scene();

    await expect(
      fx.saveRolePermissions.execute({ actor: sa.actor, roleId: "role-SUPER_ADMIN", permissions: { dashboard: "read" }, ip: null }),
    ).rejects.toBeInstanceOf(RoleLocked);
    expect((await fx.roles.findById("role-SUPER_ADMIN"))?.permissions).toEqual(DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN);
  });

  it("refuses an unknown role", async () => {
    const { fx, sa } = await scene();

    await expect(fx.saveRolePermissions.execute({ actor: sa.actor, roleId: "nope", permissions: {}, ip: null })).rejects.toBeInstanceOf(RoleNotFound);
  });

  it("is reserved to the Super administrator: a shop administrator cannot widen their own role", async () => {
    const { fx, shopAdmin } = await scene();

    await expect(
      fx.saveRolePermissions.execute({
        actor: { userId: shopAdmin.id, roleCode: "SHOP_ADMIN" },
        roleId: "role-SHOP_ADMIN",
        permissions: { users: "manage" },
        ip: null,
      }),
    ).rejects.toBeInstanceOf(SuperAdminOnly);
    expect((await fx.roles.findById("role-SHOP_ADMIN"))?.permissions).toEqual(DEFAULT_ROLE_PERMISSIONS.SHOP_ADMIN);
  });
});

describe("creating a role", () => {
  it("creates a role with a code derived from its name and records it", async () => {
    const { fx, sa } = await scene();

    const { roleId } = await fx.createRole.execute({
      actor: sa.actor,
      name: "Community manager",
      permissions: { dashboard: "read", pages: "manage" },
      ip: null,
    });

    expect(await fx.roles.findById(roleId)).toMatchObject({
      code: "COMMUNITY_MANAGER",
      name: "Community manager",
      permissions: { dashboard: "read", pages: "manage" },
    });
    expect(fx.auditLog.entries.at(-1)).toMatchObject({ action: "roles.created", module: "users", entityType: "Role", entityId: roleId });
  });

  it("refuses a name that gives the code of an existing role", async () => {
    const { fx, sa } = await scene();

    await expect(fx.createRole.execute({ actor: sa.actor, name: "Super Admin", permissions: {}, ip: null })).rejects.toBeInstanceOf(RoleNameTaken);
  });

  it("refuses a name without letters or digits", async () => {
    const { fx, sa } = await scene();

    await expect(fx.createRole.execute({ actor: sa.actor, name: " --- ", permissions: {}, ip: null })).rejects.toBeInstanceOf(InvalidRoleName);
  });

  it("is reserved to the Super administrator", async () => {
    const { fx, shopAdmin } = await scene();

    await expect(
      fx.createRole.execute({ actor: { userId: shopAdmin.id, roleCode: "SHOP_ADMIN" }, name: "Stagiaire", permissions: {}, ip: null }),
    ).rejects.toBeInstanceOf(SuperAdminOnly);
  });
});
