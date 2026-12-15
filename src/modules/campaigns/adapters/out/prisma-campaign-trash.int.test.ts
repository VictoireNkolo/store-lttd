import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaCampaignTrash } from "./prisma-campaign-trash";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

describe("PrismaCampaignTrash against PostgreSQL", () => {
  const trash = new PrismaCampaignTrash(prisma);
  beforeEach(() => prisma.campaign.deleteMany());
  afterAll(async () => {
    await prisma.campaign.deleteMany();
    await prisma.$disconnect();
  });

  it("[BO-03.4] purges a campaign trashed for more than 30 days with its targets and prices, and reports its banners", async () => {
    const campaign = (slug: string, deletedAt: Date | null) => ({ name: slug, slug, discountType: "percentage" as const, value: 10, startsAt: daysAgo(90), endsAt: daysAgo(60), deletedAt });
    await prisma.campaign.create({
      data: { ...campaign("gone", daysAgo(45)), bannerId: "banner", mobileBannerId: "mobile-banner", targets: { create: { targetId: "c1" } }, prices: { create: { itemId: "p1", price: 5_000 } } },
    });
    await prisma.campaign.create({ data: campaign("recent", daysAgo(5)) });
    await prisma.campaign.create({ data: campaign("live", null) });

    const result = await trash.purgeDeletedBefore(daysAgo(30));

    expect(result.purged).toBe(1);
    expect([...result.mediaIds].sort()).toEqual(["banner", "mobile-banner"]);
    expect(await prisma.campaignTarget.count()).toBe(0);
    expect(await prisma.campaignPrice.count()).toBe(0);
    expect((await prisma.campaign.findMany({ orderBy: { slug: "asc" } })).map((row) => row.slug)).toEqual(["live", "recent"]);
  });
});
