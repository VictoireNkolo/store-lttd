import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { audit, disconnect, identity } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";
import { InvalidCredentials } from "../../application/auth-errors";
import { DEFAULT_ROLE_PERMISSIONS } from "../../application/permissions";
import { Argon2PasswordHasher } from "./argon2-password-hasher";
import { CryptoSecretTokens } from "./crypto-secret-tokens";
import { PrismaOneTimeTokenRepository } from "./prisma-one-time-token-repository";
import { PrismaSessionRepository } from "./prisma-session-repository";

const REQUEST = { ip: "41.202.10.1", userAgent: "vitest" };

async function givenUser(email = "awa@ltdd.cm") {
  const role = await prisma.role.create({ data: { code: "SHOP_ADMIN", name: "Administrateur boutique", permissions: DEFAULT_ROLE_PERMISSIONS.SHOP_ADMIN } });
  return prisma.user.create({
    data: { name: "Awa", email, roleId: role.id, passwordHash: await new Argon2PasswordHasher().hash("tamtam2026x") },
  });
}

describe("authentication adapters against PostgreSQL", () => {
  beforeEach(async () => {
    await prisma.auditLogEntry.deleteMany();
    await prisma.session.deleteMany();
    await prisma.oneTimeToken.deleteMany();
    await prisma.user.deleteMany();
    await prisma.role.deleteMany();
  });

  afterAll(disconnect);

  it("logs in, stores only the SHA-256 of the session token, and resolves the actor", async () => {
    const user = await givenUser();

    const { sessionToken } = await identity.logIn.execute({ email: "awa@ltdd.cm", password: "tamtam2026x", ...REQUEST });

    const [session] = await prisma.session.findMany({ where: { userId: user.id } });
    expect(session?.id).toBe(new CryptoSecretTokens().hash(sessionToken));
    expect(session?.id).not.toContain(sessionToken);
    const actor = await identity.resolveSession.execute(sessionToken);
    expect(actor).toMatchObject({ userId: user.id, roleCode: "SHOP_ADMIN", roleName: "Administrateur boutique" });
  });

  it("[BO-01.2] persists failed attempts and the lock although the use case throws", async () => {
    const user = await givenUser();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(identity.logIn.execute({ email: "awa@ltdd.cm", password: "bad-password1", ...REQUEST })).rejects.toBeInstanceOf(InvalidCredentials);
    }

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.lockedUntil?.getTime()).toBeGreaterThan(Date.now());
    expect(await audit.log.count({ action: "auth.login_failed", ip: REQUEST.ip, since: new Date(Date.now() - 60_000) })).toBe(5);
    expect(await prisma.auditLogEntry.count({ where: { action: "auth.account_locked" } })).toBe(1);
  });

  it("deletes every session of a user except the kept one", async () => {
    const user = await givenUser();
    const sessions = new PrismaSessionRepository(prisma);
    const base = { userId: user.id, expiresAt: new Date(Date.now() + 3_600_000), lastActivityAt: new Date(), ip: null, userAgent: null };
    await sessions.create({ ...base, id: "a" });
    await sessions.create({ ...base, id: "b" });

    await sessions.deleteAllForUser(user.id, "b");

    expect((await prisma.session.findMany()).map((session) => session.id)).toEqual(["b"]);
  });

  it("stores one-time tokens by hash and marks them used", async () => {
    const user = await givenUser();
    const tokens = new PrismaOneTimeTokenRepository(prisma);
    await tokens.create({ userId: user.id, purpose: "passwordReset", tokenHash: "hash-1", expiresAt: new Date(Date.now() + 3_600_000) });

    const stored = await tokens.findByHash("hash-1");
    await tokens.markUsed(stored?.id ?? "", new Date());

    expect((await tokens.findByHash("hash-1"))?.usedAt).toBeInstanceOf(Date);
  });
});
