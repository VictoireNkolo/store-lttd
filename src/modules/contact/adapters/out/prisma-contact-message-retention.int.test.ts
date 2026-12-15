import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaContactMessageRetention } from "./prisma-contact-message-retention";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
const aMessage = (key: string, createdAt: Date, status: "submitted" | "handled" | "archived" = "submitted") => ({
  reference: `MSG-${key}`,
  idempotencyKey: key,
  name: "Mireille",
  subject: "Autre",
  message: "Bonjour",
  status,
  createdAt,
});

describe("PrismaContactMessageRetention against PostgreSQL", () => {
  const retention = new PrismaContactMessageRetention(prisma);
  beforeEach(() => prisma.contactMessage.deleteMany());
  afterAll(async () => {
    await prisma.contactMessage.deleteMany();
    await prisma.$disconnect();
  });

  it("[D12] deletes the messages received before the cutoff, whatever their status, and keeps the others", async () => {
    await prisma.contactMessage.createMany({ data: [aMessage("old", daysAgo(400)), aMessage("old-archived", daysAgo(500), "archived"), aMessage("recent", daysAgo(100))] });

    expect(await retention.deleteReceivedBefore(daysAgo(365))).toBe(2);
    expect(await retention.deleteReceivedBefore(daysAgo(365))).toBe(0);
    expect((await prisma.contactMessage.findMany()).map((row) => row.idempotencyKey)).toEqual(["recent"]);
  });
});
