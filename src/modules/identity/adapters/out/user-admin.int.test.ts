import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnect, identityAdmin } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";
import { DEFAULT_ROLE_PERMISSIONS, ROLE_CODES } from "../../application/permissions";
import { LastSuperAdmin } from "../../application/user-admin-errors";
import { PrismaAuditActorDirectory } from "./prisma-audit-actor-directory";

async function givenRoles() {
  await prisma.auditLogEntry.deleteMany();
  await prisma.session.deleteMany();
  await prisma.oneTimeToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.role.deleteMany();
  const roles: Record<string, string> = {};
  for (const code of ROLE_CODES) {
    roles[code] = (await prisma.role.create({ data: { code, name: code, permissions: DEFAULT_ROLE_PERMISSIONS[code] } })).id;
  }
  return roles;
}

async function givenUser(email: string, roleId: string, name = "Awa") {
  return prisma.user.create({ data: { name, email, passwordHash: "x", roleId } });
}

describe("users and roles administration against PostgreSQL", () => {
  let roles: Record<string, string> = {};

  beforeEach(async () => {
    roles = await givenRoles();
  });

  afterAll(async () => {
    await givenRoles();
    await disconnect();
  });

  it("creates the user, its hashed activation token and the journal entry in one transaction", async () => {
    const sa = await givenUser("sa@ltdd.cm", roles.SUPER_ADMIN ?? "");

    const { userId } = await identityAdmin.inviteUser.execute({
      actor: { userId: sa.id, roleCode: "SUPER_ADMIN" },
      name: "Mireille",
      email: "Mireille@LTDD.cm",
      roleId: roles.EDITOR ?? "",
      ip: "41.202.10.1",
    });

    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { role: true } });
    expect(user).toMatchObject({ email: "mireille@ltdd.cm", status: "active", mustChangePassword: true, createdBy: sa.id });
    expect(user.role.code).toBe("EDITOR");
    expect(user.passwordHash.startsWith("$argon2id$")).toBe(true);

    const tokens = await prisma.oneTimeToken.findMany({ where: { userId } });
    expect(tokens).toHaveLength(1);
    expect(tokens[0]).toMatchObject({ purpose: "activation", usedAt: null });
    expect(tokens[0]?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(tokens[0]?.expiresAt.getTime()).toBeGreaterThan(Date.now() + 71 * 3_600_000);

    const entry = await prisma.auditLogEntry.findFirstOrThrow({ where: { action: "users.created" } });
    expect(entry).toMatchObject({ userId: sa.id, entityId: userId, module: "users" });
    expect(JSON.stringify(entry)).not.toContain("argon2");
  });

  it("[BO-01.5] deactivation deletes every session of the user", async () => {
    const sa = await givenUser("sa@ltdd.cm", roles.SUPER_ADMIN ?? "");
    const target = await givenUser("ab@ltdd.cm", roles.SHOP_ADMIN ?? "");
    await prisma.session.createMany({
      data: ["s1", "s2"].map((id) => ({ id, userId: target.id, expiresAt: new Date(Date.now() + 3_600_000) })),
    });

    await identityAdmin.deactivateUser.execute({ actor: { userId: sa.id, roleCode: "SUPER_ADMIN" }, userId: target.id, ip: null });

    expect(await prisma.session.count({ where: { userId: target.id } })).toBe(0);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).status).toBe("disabled");
  });

  it("[BO-10.3] two Super administrators deactivating each other at once leave one active", async () => {
    const first = await givenUser("sa1@ltdd.cm", roles.SUPER_ADMIN ?? "", "Premier");
    const second = await givenUser("sa2@ltdd.cm", roles.SUPER_ADMIN ?? "", "Second");

    const results = await Promise.allSettled([
      identityAdmin.deactivateUser.execute({ actor: { userId: first.id, roleCode: "SUPER_ADMIN" }, userId: second.id, ip: null }),
      identityAdmin.deactivateUser.execute({ actor: { userId: second.id, roleCode: "SUPER_ADMIN" }, userId: first.id, ip: null }),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const refused = results.find((result) => result.status === "rejected");
    expect(refused?.status === "rejected" && refused.reason).toBeInstanceOf(LastSuperAdmin);
    expect(await prisma.user.count({ where: { status: "active", roleId: roles.SUPER_ADMIN } })).toBe(1);
  });

  it("[BO-10.3] two Super administrators demoting each other at once leave one", async () => {
    const first = await givenUser("sa1@ltdd.cm", roles.SUPER_ADMIN ?? "", "Premier");
    const second = await givenUser("sa2@ltdd.cm", roles.SUPER_ADMIN ?? "", "Second");

    const results = await Promise.allSettled([
      identityAdmin.updateUser.execute({ actor: { userId: first.id, roleCode: "SUPER_ADMIN" }, userId: second.id, name: "Second", roleId: roles.EDITOR ?? "", ip: null }),
      identityAdmin.updateUser.execute({ actor: { userId: second.id, roleCode: "SUPER_ADMIN" }, userId: first.id, name: "Premier", roleId: roles.EDITOR ?? "", ip: null }),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.user.count({ where: { status: "active", roleId: roles.SUPER_ADMIN } })).toBe(1);
  });

  it("creates a role and saves its permissions with the values before and after", async () => {
    const sa = await givenUser("sa@ltdd.cm", roles.SUPER_ADMIN ?? "");
    const actor = { userId: sa.id, roleCode: "SUPER_ADMIN" };

    const { roleId } = await identityAdmin.createRole.execute({ actor, name: "Community manager", permissions: { pages: "manage" }, ip: null });
    await identityAdmin.saveRolePermissions.execute({ actor, roleId, permissions: { pages: "read", media: "manage" }, ip: null });

    const row = await prisma.role.findUniqueOrThrow({ where: { id: roleId } });
    expect(row).toMatchObject({ code: "COMMUNITY_MANAGER", permissions: { pages: "read", media: "manage" } });
    const entry = await prisma.auditLogEntry.findFirstOrThrow({ where: { action: "roles.permissions_updated" } });
    expect(entry).toMatchObject({ before: { pages: "manage" }, after: { pages: "read", media: "manage" } });
  });

  it("lists users and roles for the screen without credentials", async () => {
    await givenUser("sa@ltdd.cm", roles.SUPER_ADMIN ?? "", "Victoire");

    const users = await identityAdmin.queries.listUsers();
    const roleList = await identityAdmin.queries.listRoles();

    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ name: "Victoire", roleCode: "SUPER_ADMIN", status: "active", lastLoginAt: null });
    expect(JSON.stringify(users)).not.toContain("passwordHash");
    expect(roleList.find((role) => role.code === "SUPER_ADMIN")).toMatchObject({ userCount: 1 });
  });

  it("answers the audit module's actor directory port", async () => {
    await givenUser("sa@ltdd.cm", roles.SUPER_ADMIN ?? "", "Victoire");

    const actors = await new PrismaAuditActorDirectory(prisma).list();

    expect(actors).toEqual([expect.objectContaining({ name: "Victoire", email: "sa@ltdd.cm" })]);
    expect(Object.keys(actors[0] ?? {}).sort()).toEqual(["email", "id", "name"]);
  });
});
