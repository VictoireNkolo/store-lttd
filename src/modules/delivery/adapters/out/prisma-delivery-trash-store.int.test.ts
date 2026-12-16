import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaDeliveryRepository } from "./prisma-delivery-repository";
import { PrismaDeliveryTrashStore } from "./prisma-delivery-trash-store";

describe("PrismaDeliveryTrashStore against PostgreSQL", () => {
  const store = new PrismaDeliveryTrashStore(prisma);
  beforeEach(() => prisma.deliveryZone.deleteMany());
  afterAll(async () => {
    await prisma.deliveryZone.deleteMany();
    await prisma.$disconnect();
  });

  it("[BO-03.4] lists the deleted zones, most recent first, and finds one by identifier", async () => {
    const older = await prisma.deliveryZone.create({ data: { name: "Older", fee: 1_000, deletedAt: new Date("2026-12-01T10:00:00Z") } });
    await prisma.deliveryZone.create({ data: { name: "Newer", fee: null, deletedAt: new Date("2026-12-05T10:00:00Z") } });
    const live = await prisma.deliveryZone.create({ data: { name: "Live", fee: 500 } });

    expect((await store.listTrashed()).map((item) => item.record.name)).toEqual(["Newer", "Older"]);
    expect((await store.findTrashed(older.id))?.record).toMatchObject({ name: "Older", fee: 1_000 });
    expect(await store.findTrashed(live.id)).toBeNull();
  });

  it("[BO-03.4] restores a zone, published as it was or hidden, and the repository sees it again", async () => {
    const repository = new PrismaDeliveryRepository(prisma);
    const kept = await prisma.deliveryZone.create({ data: { name: "Kept", fee: 1_000, status: "published", deletedAt: new Date() } });
    const cautious = await prisma.deliveryZone.create({ data: { name: "Cautious", fee: 1_000, status: "published", deletedAt: new Date() } });

    await store.restore(kept.id, "user-1", { asHidden: false });
    await store.restore(cautious.id, "user-1", { asHidden: true });

    expect(await repository.findZone(kept.id)).toMatchObject({ status: "published" });
    expect(await repository.findZone(cautious.id)).toMatchObject({ status: "hidden" });
    expect(await store.listTrashed()).toEqual([]);
  });
});
