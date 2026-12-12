import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { campaigns, disconnect, pricing, settings } from "@/composition-root";
import { PrismaCampaignMediaUsage } from "./prisma-campaign-media-usage";
import { PrismaCampaignRepository } from "./prisma-campaign-repository";
import { aCampaignDraft } from "../../testing/in-memory-campaigns";
import { prisma } from "@/shared/persistence/prisma-client";
import { cleanCommerce, givenCommerceCatalog } from "../../../../../tests/integration/commerce-fixtures";

const admin = { userId: "integration-admin", name: "Intégration" };
const DAY_MS = 86_400_000;

function currentPeriod() {
  return { startsAt: new Date(Date.now() - DAY_MS), endsAt: new Date(Date.now() + DAY_MS) };
}

async function clean() {
  await cleanCommerce();
  settings.reader.invalidate();
}


describe("campaign adapters against PostgreSQL", () => {
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await disconnect();
  });

  describe("campaigns", () => {
    it("[BO-06.1] saves a campaign with its rules; the displayed price follows it everywhere", async () => {
      const catalog = await givenCommerceCatalog();
      const { campaignId } = await campaigns.save.execute({
        actor: admin,
        campaignId: null,
        draft: aCampaignDraft({ ...currentPeriod(), scope: "series", targetIds: [catalog.bandeau.id], excludedProductIds: [catalog.hoodie.id] }),
      });

      expect(await campaigns.find(campaignId)).toMatchObject({ scope: "series", targetIds: [catalog.bandeau.id], excludedProductIds: [catalog.hoodie.id] });
      const prices = await pricing.display.pricesFor([{ productId: catalog.tshirt.id, variantId: catalog.tshirtL.id }, { productId: catalog.hoodie.id }]);
      expect(prices.map((price) => [price.referencePrice, price.displayPrice, price.campaign?.id ?? null])).toEqual([
        [12_000, 8_400, campaignId],
        [20_000, 20_000, null],
      ]);
      expect(await campaigns.showcase.discountedProductIds(campaignId)).toEqual([catalog.tshirt.id]);
      expect((await campaigns.list.execute())[0]).toMatchObject({ status: "active", productCount: 1 });
      expect(await prisma.auditLogEntry.count({ where: { action: "campaign.created" } })).toBe(1);
    });

    it("replaces the fixed prices on update and soft-deletes", async () => {
      const catalog = await givenCommerceCatalog();
      const draft = aCampaignDraft({ ...currentPeriod(), discountType: "fixedPrice", scope: "products", targetIds: [catalog.tshirt.id], fixedPrices: { [catalog.tshirt.id]: 6_000 } });
      const { campaignId } = await campaigns.save.execute({ actor: admin, campaignId: null, draft });
      await campaigns.save.execute({ actor: admin, campaignId, draft: { ...draft, fixedPrices: { [catalog.tshirtM.id]: 5_000 } } });

      expect((await campaigns.find(campaignId))?.fixedPrices).toEqual({ [catalog.tshirtM.id]: 5_000 });
      expect((await pricing.display.pricesFor([{ productId: catalog.tshirt.id, variantId: catalog.tshirtM.id }]))[0]?.displayPrice).toBe(5_000);

      await campaigns.remove.execute({ actor: admin, campaignId });
      expect(await campaigns.find(campaignId)).toBeNull();
      expect((await pricing.display.pricesFor([{ productId: catalog.tshirt.id, variantId: catalog.tshirtM.id }]))[0]?.displayPrice).toBe(10_000);
    });

    it("only reads the campaigns active at the given time, and finds the next bound", async () => {
      await givenCommerceCatalog();
      const now = new Date();
      const currentEnd = new Date(now.getTime() + DAY_MS);
      const laterStart = new Date(now.getTime() + 2 * DAY_MS);
      await campaigns.save.execute({ actor: admin, campaignId: null, draft: aCampaignDraft({ slug: "current", startsAt: new Date(now.getTime() - DAY_MS), endsAt: currentEnd }) });
      await campaigns.save.execute({ actor: admin, campaignId: null, draft: aCampaignDraft({ slug: "later", startsAt: laterStart, endsAt: new Date(laterStart.getTime() + DAY_MS) }) });
      const repository = new PrismaCampaignRepository(prisma);

      expect(await repository.activeRules(now)).toHaveLength(1);
      expect(await repository.upcomingRules(now)).toHaveLength(2);
      expect(await repository.nextBoundaryAfter(now)).toEqual(currentEnd);
      expect(await repository.nextBoundaryAfter(currentEnd)).toEqual(laterStart);
    });

    it("declares its banners to the media library (Utilisé par)", async () => {
      await prisma.campaign.create({ data: { name: "Soldes", slug: "soldes", discountType: "percentage", value: 30, startsAt: new Date(), endsAt: new Date(Date.now() + DAY_MS), bannerId: "media-banner" } });

      expect(await new PrismaCampaignMediaUsage(prisma).usagesOf(["media-banner", "other"])).toEqual([
        { mediaId: "media-banner", module: "campaigns", entityType: "campaign", entityId: expect.any(String), entityName: "Soldes", field: "banner", href: expect.stringMatching(/^\/admin\/soldes\//) },
      ]);
    });
  });

});
