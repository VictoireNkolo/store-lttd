import type { CatalogPricingFacts } from "@/modules/catalog/ports/pricing-facts";
import type { Clock } from "@/shared/kernel/clock";
import type { CampaignRepository } from "../ports/campaign-repository";
import type { CampaignShowcase, ShowcaseCampaign } from "../ports/campaign-showcase";
import type { DisplayPricing } from "../ports/display-pricing";
import { campaignStatus, type Campaign } from "./campaign";

type Dependencies = { campaigns: CampaignRepository; catalog: CatalogPricingFacts; pricing: DisplayPricing; clock: Clock };

export function toShowcase(campaign: Campaign, status: "scheduled" | "active"): ShowcaseCampaign {
  return {
    id: campaign.id,
    name: campaign.name,
    slug: campaign.slug,
    kind: campaign.kind,
    status,
    badgeLabel: campaign.badgeLabel,
    intro: campaign.intro,
    startsAt: campaign.startsAt,
    endsAt: campaign.endsAt,
    bannerId: campaign.bannerId,
    mobileBannerId: campaign.mobileBannerId,
    showInMenu: campaign.showInMenu,
    showCountdown: campaign.showCountdown,
    showInAnnouncementBar: campaign.showInAnnouncementBar,
    announcementText: campaign.announcementText,
    seoTitle: campaign.seoTitle,
    seoDescription: campaign.seoDescription,
    seoImageId: campaign.seoImageId,
  };
}

export class CampaignShowcaseService implements CampaignShowcase {
  constructor(private readonly deps: Dependencies) {}

  async active(): Promise<ShowcaseCampaign[]> {
    const now = this.deps.clock.now();
    return (await this.deps.campaigns.list())
      .filter((campaign) => campaignStatus(campaign, now) === "active")
      .sort((a, b) => b.priority - a.priority || a.endsAt.getTime() - b.endsAt.getTime())
      .map((campaign) => toShowcase(campaign, "active"));
  }

  async activeAndUpcoming(): Promise<ShowcaseCampaign[]> {
    const now = this.deps.clock.now();
    return (await this.deps.campaigns.list())
      .flatMap((campaign) => {
        const status = campaignStatus(campaign, now);
        return status === "active" || status === "scheduled" ? [toShowcase(campaign, status)] : [];
      })
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  }

  async activeBySlug(slug: string): Promise<ShowcaseCampaign | null> {
    return (await this.active()).find((campaign) => campaign.slug === slug) ?? null;
  }

  async discountedProductIds(campaignId: string): Promise<string[]> {
    const campaign = await this.deps.campaigns.findById(campaignId);
    if (!campaign) return [];
    const productIds = await this.deps.catalog.publishedProductIdsIn({
      scope: campaign.scope,
      targetIds: campaign.targetIds,
      excludedProductIds: campaign.excludedProductIds,
    });
    const candidates = await this.candidateRequests(campaign, productIds);
    const prices = await this.deps.pricing.pricesFor(candidates);
    return [...new Set(prices.filter((price) => price.campaign?.id === campaignId).map((price) => price.productId))];
  }

  async secondsUntilNextChange(maxSeconds: number): Promise<number> {
    const now = this.deps.clock.now();
    const next = await this.deps.campaigns.nextBoundaryAfter(now);
    if (!next) return maxSeconds;
    return Math.max(1, Math.min(maxSeconds, Math.ceil((next.getTime() - now.getTime()) / 1000)));
  }

  // A variant-scoped or variant-priced campaign may discount only some variants: ask for those too.
  private async candidateRequests(campaign: Campaign, productIds: string[]): Promise<{ productId: string; variantId?: string }[]> {
    const variantIds = new Set([...(campaign.scope === "variants" ? campaign.targetIds : []), ...Object.keys(campaign.fixedPrices)]);
    const products = productIds.map((productId) => ({ productId }));
    if (variantIds.size === 0) return products;
    const variantFacts = await this.deps.catalog.factsFor(productIds.flatMap((productId) => [...variantIds].map((variantId) => ({ productId, variantId }))));
    return [...products, ...variantFacts.map((fact) => ({ productId: fact.productId, variantId: fact.variantId ?? undefined }))];
  }
}
