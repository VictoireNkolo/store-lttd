import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnect, identity } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";
import { DEFAULT_ROLE_PERMISSIONS, ROLE_CODES } from "../../application/permissions";
import { EmailAlreadyUsed } from "../../application/create-super-admin";
import { Argon2PasswordHasher } from "./argon2-password-hasher";
import { PrismaRoleRepository } from "./prisma-role-repository";

describe("identity adapters against PostgreSQL", () => {
  beforeEach(async () => {
    await prisma.auditLogEntry.deleteMany();
    await prisma.session.deleteMany();
    await prisma.oneTimeToken.deleteMany();
    await prisma.user.deleteMany();
    await prisma.role.deleteMany();
    for (const code of ROLE_CODES) {
      await prisma.role.create({ data: { code, name: code, permissions: DEFAULT_ROLE_PERMISSIONS[code] } });
    }
  });

  afterAll(disconnect);

  it("maps a role and its permissions to the domain", async () => {
    const role = await new PrismaRoleRepository(prisma).findByCode("ORDER_MANAGER");

    expect(role).toMatchObject({ code: "ORDER_MANAGER", permissions: DEFAULT_ROLE_PERMISSIONS.ORDER_MANAGER });
  });

  it("creates the Super administrator with an Argon2id hash and an audit entry, in one transaction", async () => {
    const { userId } = await identity.createSuperAdmin.execute({ name: "Victoire", email: "Admin@LTDD.cm", password: "tamtam2026x" });

    const row = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { role: true } });
    expect(row.email).toBe("admin@ltdd.cm");
    expect(row.role.code).toBe("SUPER_ADMIN");
    expect(row.passwordHash.startsWith("$argon2id$")).toBe(true);
    expect(await new Argon2PasswordHasher().verify(row.passwordHash, "tamtam2026x")).toBe(true);

    const entries = await prisma.auditLogEntry.findMany({ where: { entityId: userId } });
    expect(entries).toHaveLength(1);
    expect(JSON.stringify(entries[0]?.after)).not.toContain("argon2");
  });

  it("rejects a duplicate e-mail and leaves no partial write", async () => {
    await identity.createSuperAdmin.execute({ name: "V", email: "admin@ltdd.cm", password: "tamtam2026x" });

    await expect(identity.createSuperAdmin.execute({ name: "W", email: "ADMIN@ltdd.cm", password: "tamtam2026x" })).rejects.toBeInstanceOf(
      EmailAlreadyUsed,
    );
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.auditLogEntry.count()).toBe(1);
  });
});
