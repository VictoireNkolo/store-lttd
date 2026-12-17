import { describe, expect, it } from "vitest";
import { aFakeProduct, InMemoryCommerceCatalog } from "@/modules/catalog/testing/in-memory-commerce-catalog";
import { fixedClock } from "@/shared/kernel/clock";
import { aCampaignDraft, InMemoryCampaignRepository } from "../testing/in-memory-campaigns";
import { PreviewCampaignLanding } from "./campaign-landing-preview";

const NOW = new Date("2026-12-12T10:00:00+01:00");
const JANUARY = { startsAt: new Date("2027-01-05T00:00:00+01:00"), endsAt: new Date("2027-01-10T00:00:00+01:00") };

function setup() {
  const campaigns = new InMemoryCampaignRepository(() => NOW);
  const catalog = new InMemoryCommerceCatalog([aFakeProduct({ id: "p1", basePrice: 10_000 }), aFakeProduct({ id: "p2", ref: "LTDD-HD-001", basePrice: 20_000 })], []);
  const preview = new PreviewCampaignLanding({ campaigns, catalog, clock: fixedClock(NOW) });
  return { campaigns, preview };
}

describe("PreviewCampaignLanding (signed preview of a campaign, decision of 17 Dec 2026)", () => {
  it("[BO-03.5] prices a scheduled campaign as the visitor will see it once it runs, with the server rules", async () => {
    const { campaigns, preview } = setup();
    const id = campaigns.given(aCampaignDraft({ slug: "janvier", name: "Janvier", ...JANUARY }));

    const landing = await preview.execute(id);

    expect(landing?.campaign).toMatchObject({ id, slug: "janvier", name: "Janvier" });
    expect(landing?.productIds.sort()).toEqual(["p1", "p2"]);
    const prices = await landing?.pricing.pricesFor([{ productId: "p1" }]);
    expect(prices?.[0]).toMatchObject({ referencePrice: 10_000, displayPrice: 7_000, campaign: expect.objectContaining({ id }) });
  });

  it("[BO-03.5] previews a disabled campaign as if it were enabled", async () => {
    const { campaigns, preview } = setup();
    const id = campaigns.given(aCampaignDraft({ enabled: false, scope: "products", targetIds: ["p2"] }));

    const landing = await preview.execute(id);

    expect(landing?.productIds).toEqual(["p2"]);
    expect((await landing?.pricing.pricesFor([{ productId: "p2" }]))?.[0]?.displayPrice).toBe(14_000);
  });

  it("[FO-05.2] leaves out a product that a campaign of higher priority running at the same time keeps", async () => {
    const { campaigns, preview } = setup();
    const id = campaigns.given(aCampaignDraft({ slug: "janvier", ...JANUARY, priority: 1 }));
    campaigns.given(aCampaignDraft({ slug: "flash", name: "Flash", ...JANUARY, priority: 5, scope: "products", targetIds: ["p1"] }));

    expect((await preview.execute(id))?.productIds).toEqual(["p2"]);
  });

  it("does not change the real displayed price, and knows no unknown campaign", async () => {
    const { campaigns, preview } = setup();
    campaigns.given(aCampaignDraft({ slug: "janvier", ...JANUARY }));

    expect(await preview.execute("unknown")).toBeNull();
    expect((await campaigns.activeRules(NOW)).map((rule) => rule.id)).toEqual([]);
  });
});
