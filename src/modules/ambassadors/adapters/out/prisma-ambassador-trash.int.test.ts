import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaAmbassadorTrash } from "./prisma-ambassador-trash";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

describe("PrismaAmbassadorTrash against PostgreSQL", () => {
  const trash = new PrismaAmbassadorTrash(prisma);
  beforeEach(() => prisma.ambassador.deleteMany());
  afterAll(async () => {
    await prisma.ambassador.deleteMany();
    await prisma.$disconnect();
  });

  it("[BO-03.4] purges the ambassadors trashed for more than 30 days and reports their portrait, gallery and consent document", async () => {
    await prisma.ambassador.create({
      data: { slug: "gone", name: "Gone", portraitId: "portrait", galleryIds: ["gallery-1", "gallery-2"], consentDocumentId: "consent", seoImageId: "share", deletedAt: daysAgo(35) },
    });
    await prisma.ambassador.create({ data: { slug: "recent", name: "Recent", portraitId: "kept", deletedAt: daysAgo(2) } });
    await prisma.ambassador.create({ data: { slug: "live", name: "Live" } });

    const result = await trash.purgeDeletedBefore(daysAgo(30));

    expect(result.purged).toBe(1);
    expect([...result.mediaIds].sort()).toEqual(["consent", "gallery-1", "gallery-2", "portrait", "share"]);
    expect((await prisma.ambassador.findMany({ orderBy: { slug: "asc" } })).map((row) => row.slug)).toEqual(["live", "recent"]);
  });
});
