import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaAwardTrash } from "./prisma-award-trash";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

describe("PrismaAwardTrash against PostgreSQL", () => {
  const trash = new PrismaAwardTrash(prisma);
  beforeEach(() => prisma.award.deleteMany());
  afterAll(async () => {
    await prisma.award.deleteMany();
    await prisma.$disconnect();
  });

  it("[BO-03.4] purges the awards trashed for more than 30 days and reports their photos and certificate", async () => {
    await prisma.award.create({
      data: { slug: "gone", name: "Gone", year: 2023, photoId: "photo", trophyPhotoId: "trophy", certificateId: "certificate", ceremonyPhotoIds: ["ceremony-1"], deletedAt: daysAgo(31) },
    });
    await prisma.award.create({ data: { slug: "recent", name: "Recent", year: 2024, photoId: "kept", deletedAt: daysAgo(4) } });
    await prisma.award.create({ data: { slug: "live", name: "Live", year: 2025 } });

    const result = await trash.purgeDeletedBefore(daysAgo(30));

    expect(result.purged).toBe(1);
    expect([...result.mediaIds].sort()).toEqual(["ceremony-1", "certificate", "photo", "trophy"]);
    expect((await prisma.award.findMany({ orderBy: { slug: "asc" } })).map((row) => row.slug)).toEqual(["live", "recent"]);
  });
});
