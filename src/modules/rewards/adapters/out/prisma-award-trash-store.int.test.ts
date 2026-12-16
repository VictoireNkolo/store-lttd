import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaAwardRepository } from "./prisma-award-repository";
import { PrismaAwardTrashStore } from "./prisma-award-trash-store";

describe("PrismaAwardTrashStore against PostgreSQL", () => {
  const store = new PrismaAwardTrashStore(prisma);
  beforeEach(() => prisma.award.deleteMany());
  afterAll(async () => {
    await prisma.award.deleteMany();
    await prisma.$disconnect();
  });

  it("[BO-03.4] lists the deleted awards with their media, most recent first, and finds one by identifier", async () => {
    const older = await prisma.award.create({ data: { slug: "older", name: "Older", year: 2023, photoId: "photo", ceremonyPhotoIds: ["ceremony"], deletedAt: new Date("2026-12-01T10:00:00Z") } });
    await prisma.award.create({ data: { slug: "newer", name: "Newer", year: 2024, deletedAt: new Date("2026-12-05T10:00:00Z") } });
    const live = await prisma.award.create({ data: { slug: "live", name: "Live", year: 2025 } });

    expect((await store.listTrashed()).map((item) => item.record.slug)).toEqual(["newer", "older"]);
    expect((await store.findTrashed(older.id))?.record).toMatchObject({ year: 2023, photoId: "photo", ceremonyPhotoIds: ["ceremony"] });
    expect(await store.findTrashed(live.id)).toBeNull();
  });

  it("[BO-03.4] restores an award, published as it was or hidden, and the repository sees it again", async () => {
    const repository = new PrismaAwardRepository(prisma);
    const kept = await prisma.award.create({ data: { slug: "kept", name: "Kept", year: 2023, status: "published", deletedAt: new Date() } });
    const cautious = await prisma.award.create({ data: { slug: "cautious", name: "Cautious", year: 2023, status: "published", deletedAt: new Date() } });

    await store.restore(kept.id, "user-1", { asHidden: false });
    await store.restore(cautious.id, "user-1", { asHidden: true });

    expect(await repository.findById(kept.id)).toMatchObject({ status: "published" });
    expect(await repository.findById(cautious.id)).toMatchObject({ status: "hidden" });
    expect(await store.listTrashed()).toEqual([]);
  });
});
