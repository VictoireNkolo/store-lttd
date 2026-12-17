import type { CatalogPricingFacts } from "@/modules/catalog/ports/pricing-facts";
import type { Clock } from "@/shared/kernel/clock";
import type { CampaignRepository } from "../ports/campaign-repository";
import type { ShowcaseCampaign } from "../ports/campaign-showcase";
import type { DisplayPricing } from "../ports/display-pricing";
import { toPricingRule } from "./campaign";
import { CampaignDisplayPricing } from "./campaign-display-pricing";
import { CampaignShowcaseService, toShowcase } from "./campaign-showcase-service";

type Dependencies = { campaigns: CampaignRepository; catalog: CatalogPricingFacts; clock: Clock };

export type CampaignLandingPreview = {
  campaign: ShowcaseCampaign;
  // Published products this campaign would discount, with the other campaigns running at that moment.
  productIds: string[];
  // The displayed prices of that moment, computed by the same rules as the storefront (ComputeDisplayPrice).
  pricing: DisplayPricing;
};

function clamp(now: Date, startsAt: Date, endsAt: Date): Date {
  if (now < startsAt) return startsAt;
  return now > endsAt ? endsAt : now;
}

// Signed preview of a campaign page (decision of 17 Dec 2026): what the visitor will see while the campaign runs,
// even if it is scheduled, ended or disabled. The campaign is priced as if enabled, at the first moment of its period
// still to come, among the campaigns that run then. Only reads: no stored price or campaign changes.
export class PreviewCampaignLanding {
  constructor(private readonly deps: Dependencies) {}

  async execute(campaignId: string): Promise<CampaignLandingPreview | null> {
    const campaign = await this.deps.campaigns.findById(campaignId);
    if (!campaign) return null;
    const at = clamp(this.deps.clock.now(), campaign.startsAt, campaign.endsAt);
    const running = { ...toPricingRule(campaign), enabled: true };
    const clock: Clock = { now: () => at };
    const rules = {
      activeRules: async (moment: Date) => [...(await this.deps.campaigns.activeRules(moment)).filter((rule) => rule.id !== campaign.id), running],
    };
    const pricing = new CampaignDisplayPricing({ catalog: this.deps.catalog, campaigns: rules, clock });
    const showcase = new CampaignShowcaseService({ campaigns: this.deps.campaigns, catalog: this.deps.catalog, pricing, clock });

    return { campaign: toShowcase(campaign, "active"), productIds: await showcase.discountedProductIds(campaign.id), pricing };
  }
}
