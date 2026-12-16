import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaAmbassadorRepository } from "./prisma-ambassador-repository";
import { PrismaAmbassadorTrashStore } from "./prisma-ambassador-trash-store";

describe("PrismaAmbassadorTrashStore against PostgreSQL", () => {
  const store = new PrismaAmbassadorTrashStore(prisma);
  beforeEach(() => prisma.ambassador.deleteMany());
  afterAll(async () => {
    await prisma.ambassador.deleteMany();
    await prisma.$disconnect();
  });

  it("[BO-03.4] lists the deleted ambassadors with their consent, most recent first, and finds one by identifier", async () => {
    const older = await prisma.ambassador.create({ data: { slug: "older", name: "Older", consentDocumentId: "consent", consentDate: new Date("2026-01-01T00:00:00Z"), deletedAt: new Date("2026-12-01T10:00:00Z") } });
    await prisma.ambassador.create({ data: { slug: "newer", name: "Newer", deletedAt: new Date("2026-12-05T10:00:00Z") } });
    const live = await prisma.ambassador.create({ data: { slug: "live", name: "Live" } });

    expect((await store.listTrashed()).map((item) => item.record.slug)).toEqual(["newer", "older"]);
    expect((await store.findTrashed(older.id))?.record).toMatchObject({ consentDocumentId: "consent", consentDate: new Date("2026-01-01T00:00:00Z") });
    expect(await store.findTrashed(live.id)).toBeNull();
  });

  it("[BO-03.4] restores an ambassador, published as it was or hidden, and the repository sees it again", async () => {
    const repository = new PrismaAmbassadorRepository(prisma);
    const kept = await prisma.ambassador.create({ data: { slug: "kept", name: "Kept", status: "published", deletedAt: new Date() } });
    const cautious = await prisma.ambassador.create({ data: { slug: "cautious", name: "Cautious", status: "published", deletedAt: new Date() } });

    await store.restore(kept.id, "user-1", { asHidden: false });
    await store.restore(cautious.id, "user-1", { asHidden: true });

    expect(await repository.findById(kept.id)).toMatchObject({ status: "published" });
    expect(await repository.findById(cautious.id)).toMatchObject({ status: "hidden" });
    expect(await store.listTrashed()).toEqual([]);
  });
});
