import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaCampaignRepository } from "./prisma-campaign-repository";
import { PrismaCampaignTrashStore } from "./prisma-campaign-trash-store";

const campaign = (slug: string, deletedAt: Date | null) => ({
  name: slug,
  slug,
  discountType: "percentage" as const,
  value: 10,
  startsAt: new Date("2026-12-01T00:00:00Z"),
  endsAt: new Date("2026-12-31T00:00:00Z"),
  deletedAt,
});

describe("PrismaCampaignTrashStore against PostgreSQL", () => {
  const store = new PrismaCampaignTrashStore(prisma);
  beforeEach(() => prisma.campaign.deleteMany());
  afterAll(async () => {
    await prisma.campaign.deleteMany();
    await prisma.$disconnect();
  });

  it("[BO-03.4] lists the deleted campaigns with their targets and fixed prices, most recent first, and not the live ones", async () => {
    await prisma.campaign.create({ data: { ...campaign("older", new Date("2026-12-01T10:00:00Z")), targets: { create: { targetId: "c1" } } } });
    await prisma.campaign.create({ data: { ...campaign("newer", new Date("2026-12-05T10:00:00Z")), prices: { create: { itemId: "p1", price: 5_000 } } } });
    await prisma.campaign.create({ data: campaign("live", null) });

    const trashed = await store.listTrashed();

    expect(trashed.map((item) => item.record.slug)).toEqual(["newer", "older"]);
    expect(trashed[0]?.record.fixedPrices).toEqual({ p1: 5_000 });
    expect(trashed[1]?.record.targetIds).toEqual(["c1"]);
    expect(trashed[0]?.deletedAt).toEqual(new Date("2026-12-05T10:00:00Z"));
  });

  it("[BO-03.4] finds a deleted campaign by identifier, and nothing for a live one", async () => {
    const gone = await prisma.campaign.create({ data: campaign("gone", new Date()) });
    const live = await prisma.campaign.create({ data: campaign("live", null) });

    expect((await store.findTrashed(gone.id))?.record.slug).toBe("gone");
    expect(await store.findTrashed(live.id)).toBeNull();
  });

  it("[BO-03.4] restores a campaign, enabled as it was or disabled, and the repository sees it again", async () => {
    const repository = new PrismaCampaignRepository(prisma);
    const kept = await prisma.campaign.create({ data: { ...campaign("kept", new Date()), enabled: true } });
    const disabled = await prisma.campaign.create({ data: { ...campaign("cautious", new Date()), enabled: true } });

    await store.restore(kept.id, "user-1", { asHidden: false });
    await store.restore(disabled.id, "user-1", { asHidden: true });

    expect(await repository.findById(kept.id)).toMatchObject({ enabled: true });
    expect(await repository.findById(disabled.id)).toMatchObject({ enabled: false });
    expect((await prisma.campaign.findUniqueOrThrow({ where: { id: kept.id } })).deletedAt).toBeNull();
    expect(await store.listTrashed()).toEqual([]);
  });
});
