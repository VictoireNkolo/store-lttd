import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaAuditRetention } from "./prisma-audit-retention";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

describe("PrismaAuditRetention against PostgreSQL", () => {
  const retention = new PrismaAuditRetention(prisma);
  beforeEach(() => prisma.auditLogEntry.deleteMany());
  afterAll(async () => {
    await prisma.auditLogEntry.deleteMany();
    await prisma.$disconnect();
  });

  it("[BO-10.5] deletes the entries older than the cutoff although the trigger refuses any update", async () => {
    await prisma.auditLogEntry.createMany({ data: [{ action: "x.old", module: "x", createdAt: daysAgo(400) }, { action: "x.recent", module: "x", createdAt: daysAgo(100) }] });
    await expect(prisma.auditLogEntry.updateMany({ data: { module: "y" } })).rejects.toThrow();

    expect(await retention.deleteCreatedBefore(daysAgo(365))).toBe(1);
    expect((await prisma.auditLogEntry.findMany()).map((row) => row.action)).toEqual(["x.recent"]);
  });
});
