import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaPartnerTrash } from "./prisma-partner-trash";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

async function clean() {
  await prisma.partner.deleteMany();
  await prisma.partnerCategory.deleteMany();
}

describe("PrismaPartnerTrash against PostgreSQL", () => {
  const trash = new PrismaPartnerTrash(prisma);
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await prisma.$disconnect();
  });

  it("[BO-03.4] purges the partners trashed for more than 30 days and reports their logos", async () => {
    const category = await prisma.partnerCategory.create({ data: { slug: "sponsors", name: "Sponsors" } });
    const partner = (slug: string, deletedAt: Date | null, extra: object = {}) => ({ slug, name: slug, categoryId: category.id, deletedAt, ...extra });
    await prisma.partner.createMany({ data: [partner("gone", daysAgo(31), { logoDarkId: "logo-dark", logoLightId: "logo-light" }), partner("recent", daysAgo(5)), partner("live", null)] });

    const result = await trash.purgeDeletedBefore(daysAgo(30));

    expect(result.purged).toBe(1);
    expect([...result.mediaIds].sort()).toEqual(["logo-dark", "logo-light"]);
    expect((await prisma.partner.findMany({ orderBy: { slug: "asc" } })).map((row) => row.slug)).toEqual(["live", "recent"]);
  });
});
