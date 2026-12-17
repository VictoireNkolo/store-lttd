import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaCampaignReferenceStore } from "./prisma-campaign-reference-store";

const campaign = (slug: string, deletedAt: Date | null = null) => ({
  name: slug,
  slug,
  discountType: "fixedPrice" as const,
  scope: "products" as const,
  startsAt: new Date("2026-12-01T00:00:00Z"),
  endsAt: new Date("2026-12-31T00:00:00Z"),
  deletedAt,
});

describe("PrismaCampaignReferenceStore against PostgreSQL", () => {
  const store = new PrismaCampaignReferenceStore(prisma);
  beforeEach(() => prisma.campaign.deleteMany());
  afterAll(async () => {
    await prisma.campaign.deleteMany();
    await prisma.$disconnect();
  });

  it("finds the campaigns, trashed ones included, that name an item, and removes only those identifiers", async () => {
    await prisma.campaign.create({
      data: { ...campaign("targets"), targets: { create: [{ targetId: "p1" }, { targetId: "p2" }] }, prices: { create: [{ itemId: "p2", price: 5_000 }] } },
    });
    await prisma.campaign.create({ data: { ...campaign("trashed", new Date()), exclusions: { create: [{ productId: "p1" }] } } });
    await prisma.campaign.create({ data: { ...campaign("prices"), prices: { create: [{ itemId: "v1", price: 4_000 }, { itemId: "v2", price: 3_000 }] } } });
    await prisma.campaign.create({ data: { ...campaign("untouched"), targets: { create: [{ targetId: "p9" }] } } });

    const found = await store.referencing(["p1", "v1"]);
    expect(found.map((item) => item.slug).sort()).toEqual(["prices", "targets", "trashed"]);
    expect(found.find((item) => item.slug === "targets")).toMatchObject({ targetIds: expect.arrayContaining(["p1", "p2"]), fixedPrices: { p2: 5_000 } });

    await store.removeReferences(["p1", "v1"]);

    expect((await prisma.campaignTarget.findMany({ orderBy: { targetId: "asc" } })).map((row) => row.targetId)).toEqual(["p2", "p9"]);
    expect(await prisma.campaignExclusion.count()).toBe(0);
    expect((await prisma.campaignPrice.findMany({ orderBy: { itemId: "asc" } })).map((row) => row.itemId)).toEqual(["p2", "v2"]);
    expect(await prisma.campaign.count()).toBe(4);
  });

  it("[BO-05 §7] disables, among the campaigns given, only the enabled ones the database confirms without target or fixed price, and says which", async () => {
    const percentage = { discountType: "percentage" as const, value: 10 };
    const noTarget = await prisma.campaign.create({ data: { ...campaign("no-target"), ...percentage } });
    const savedMeanwhile = await prisma.campaign.create({ data: { ...campaign("saved-meanwhile"), ...percentage, targets: { create: [{ targetId: "p9" }] } } });
    const noPrice = await prisma.campaign.create({ data: { ...campaign("no-price"), scope: "all" } });
    const priceLeft = await prisma.campaign.create({ data: { ...campaign("price-left"), scope: "all", prices: { create: [{ itemId: "v2", price: 3_000 }] } } });
    const wholeCatalog = await prisma.campaign.create({ data: { ...campaign("whole"), ...percentage, scope: "all" } });
    const alreadyOff = await prisma.campaign.create({ data: { ...campaign("off"), ...percentage, enabled: false } });
    const notGiven = await prisma.campaign.create({ data: { ...campaign("not-given"), ...percentage } });

    const disabled = await store.disableLeftWithoutTarget([noTarget.id, savedMeanwhile.id, noPrice.id, priceLeft.id, wholeCatalog.id, alreadyOff.id]);

    expect(disabled.sort()).toEqual([noTarget.id, noPrice.id].sort());
    const enabled = await prisma.campaign.findMany({ where: { enabled: true }, select: { id: true } });
    expect(enabled.map((row) => row.id).sort()).toEqual([savedMeanwhile.id, priceLeft.id, wholeCatalog.id, notGiven.id].sort());
    expect(await store.disableLeftWithoutTarget([])).toEqual([]);
  });
});
