import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaCredentialRetention } from "./prisma-credential-retention";

const DAY_MS = 86_400_000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY_MS);

async function clean() {
  await prisma.oneTimeToken.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany({ where: { email: "retention@example.com" } });
  await prisma.role.deleteMany({ where: { code: "retention-role" } });
}

describe("PrismaCredentialRetention against PostgreSQL", () => {
  const retention = new PrismaCredentialRetention(prisma);
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await prisma.$disconnect();
  });

  it("[BO-01.4] removes expired and idle sessions, and keeps the live ones", async () => {
    const role = await prisma.role.create({ data: { code: "retention-role", name: "Rôle", permissions: {} } });
    const user = await prisma.user.create({ data: { name: "Awa", email: "retention@example.com", passwordHash: "x", roleId: role.id } });
    const session = (id: string, expiresIn: number, idleDays: number) => ({ id, userId: user.id, expiresAt: daysFromNow(expiresIn), lastActivityAt: daysFromNow(-idleDays) });
    await prisma.session.createMany({ data: [session("expired", -1, 0), session("idle", 5, 2), session("live", 5, 0)] });

    expect(await retention.deleteExpiredSessions({ now: new Date(), idleBefore: daysFromNow(-1) })).toBe(2);
    expect((await prisma.session.findMany()).map((row) => row.id)).toEqual(["live"]);
  });

  it("[BO-01.3] removes the expired and the used one-time links, and keeps the pending ones", async () => {
    const role = await prisma.role.create({ data: { code: "retention-role", name: "Rôle", permissions: {} } });
    const user = await prisma.user.create({ data: { name: "Awa", email: "retention@example.com", passwordHash: "x", roleId: role.id } });
    const token = (tokenHash: string, expiresIn: number, used: boolean) => ({ userId: user.id, purpose: "passwordReset" as const, tokenHash, expiresAt: daysFromNow(expiresIn), usedAt: used ? new Date() : null });
    await prisma.oneTimeToken.createMany({ data: [token("expired", -1, false), token("used", 1, true), token("pending", 1, false)] });

    expect(await retention.deleteSpentTokens(new Date())).toBe(2);
    expect((await prisma.oneTimeToken.findMany()).map((row) => row.tokenHash)).toEqual(["pending"]);
  });
});
