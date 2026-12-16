import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaPartnerRepository } from "./prisma-partner-repository";
import { PrismaPartnerTrashStore } from "./prisma-partner-trash-store";

async function clean() {
  await prisma.partner.deleteMany();
  await prisma.partnerCategory.deleteMany();
}

describe("PrismaPartnerTrashStore against PostgreSQL", () => {
  const store = new PrismaPartnerTrashStore(prisma);
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await prisma.$disconnect();
  });

  async function givenPartners() {
    const category = await prisma.partnerCategory.create({ data: { slug: "sponsors", name: "Sponsors" } });
    const partner = (slug: string, deletedAt: Date | null, extra: object = {}) => prisma.partner.create({ data: { slug, name: slug, categoryId: category.id, deletedAt, ...extra } });
    return { partner };
  }

  it("[BO-03.4] lists the deleted partners, most recent first, and finds one by identifier", async () => {
    const { partner } = await givenPartners();
    const older = await partner("older", new Date("2026-12-01T10:00:00Z"), { logoDarkId: "logo" });
    await partner("newer", new Date("2026-12-05T10:00:00Z"));
    const live = await partner("live", null);

    expect((await store.listTrashed()).map((item) => item.record.slug)).toEqual(["newer", "older"]);
    expect((await store.findTrashed(older.id))?.record).toMatchObject({ slug: "older", logoDarkId: "logo" });
    expect(await store.findTrashed(live.id)).toBeNull();
  });

  it("[BO-03.4] restores a partner, published as it was or hidden, and the repository sees it again", async () => {
    const { partner } = await givenPartners();
    const repository = new PrismaPartnerRepository(prisma);
    const kept = await partner("kept", new Date(), { status: "published" });
    const cautious = await partner("cautious", new Date(), { status: "published" });

    await store.restore(kept.id, "user-1", { asHidden: false });
    await store.restore(cautious.id, "user-1", { asHidden: true });

    expect(await repository.findById(kept.id)).toMatchObject({ status: "published" });
    expect(await repository.findById(cautious.id)).toMatchObject({ status: "hidden" });
    expect(await store.listTrashed()).toEqual([]);
  });
});
