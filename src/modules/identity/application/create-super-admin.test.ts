import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { FakePasswordHasher, InMemoryRoleRepository, InMemoryUserRepository } from "../testing/in-memory-identity";
import { CreateSuperAdmin, EmailAlreadyUsed, SuperAdminRoleMissing, WeakPassword } from "./create-super-admin";

describe("CreateSuperAdmin", () => {
  let users: InMemoryUserRepository;
  let roles: InMemoryRoleRepository;
  let auditLog: InMemoryAuditLog;
  let createSuperAdmin: CreateSuperAdmin;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    roles = InMemoryRoleRepository.withDefaultRoles();
    auditLog = new InMemoryAuditLog();
    createSuperAdmin = new CreateSuperAdmin({ users, roles, hasher: new FakePasswordHasher(), auditLog });
  });

  it("creates an active Super administrator with a hashed password and a normalized e-mail", async () => {
    const { userId } = await createSuperAdmin.execute({ name: "Victoire", email: "  Admin@LTDD.cm ", password: "tamtam2026x" });

    const user = await users.findByEmail("admin@ltdd.cm");
    expect(user).toMatchObject({ id: userId, name: "Victoire", status: "active", roleId: "role-SUPER_ADMIN", mustChangePassword: true });
    expect(users.passwordHashOf(userId)).toBe("hashed:tamtam2026x");
  });

  it("records the creation in the audit log without any password", async () => {
    const { userId } = await createSuperAdmin.execute({ name: "Victoire", email: "admin@ltdd.cm", password: "tamtam2026x" });

    expect(auditLog.entries).toEqual([
      expect.objectContaining({ action: "user.created", module: "users", entityType: "User", entityId: userId, userId: null }),
    ]);
    expect(JSON.stringify(auditLog.entries)).not.toContain("tamtam2026x");
  });

  it("refuses a weak password", async () => {
    await expect(createSuperAdmin.execute({ name: "V", email: "a@ltdd.cm", password: "short" })).rejects.toBeInstanceOf(WeakPassword);
  });

  it("refuses an e-mail already used, whatever its case", async () => {
    await createSuperAdmin.execute({ name: "V", email: "admin@ltdd.cm", password: "tamtam2026x" });

    await expect(
      createSuperAdmin.execute({ name: "W", email: "ADMIN@ltdd.cm", password: "tamtam2026x" }),
    ).rejects.toBeInstanceOf(EmailAlreadyUsed);
  });

  it("fails when the roles have not been seeded", async () => {
    createSuperAdmin = new CreateSuperAdmin({
      users,
      roles: new InMemoryRoleRepository(),
      hasher: new FakePasswordHasher(),
      auditLog,
    });

    await expect(createSuperAdmin.execute({ name: "V", email: "a@ltdd.cm", password: "tamtam2026x" })).rejects.toBeInstanceOf(
      SuperAdminRoleMissing,
    );
  });
});
