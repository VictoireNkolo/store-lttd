import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaDeliveryTrash } from "./prisma-delivery-trash";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

describe("PrismaDeliveryTrash against PostgreSQL", () => {
  const trash = new PrismaDeliveryTrash(prisma);
  beforeEach(() => prisma.deliveryZone.deleteMany());
  afterAll(async () => {
    await prisma.deliveryZone.deleteMany();
    await prisma.$disconnect();
  });

  it("[BO-03.4] purges the zones trashed for more than 30 days and keeps the others", async () => {
    await prisma.deliveryZone.createMany({ data: [{ name: "Gone", deletedAt: daysAgo(40) }, { name: "Recent", deletedAt: daysAgo(3) }, { name: "Live" }] });

    expect(await trash.purgeDeletedBefore(daysAgo(30))).toEqual({ purged: 1, mediaIds: [] });
    expect((await prisma.deliveryZone.findMany({ orderBy: { name: "asc" } })).map((row) => row.name)).toEqual(["Live", "Recent"]);
  });
});
