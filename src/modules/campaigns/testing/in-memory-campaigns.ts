import { CampaignDisplayPricing } from "../application/campaign-display-pricing";
import type { DisplayPricing } from "../ports/display-pricing";
import { campaignStatus, toPricingRule, type Campaign, type CampaignDraft, type PricingRule } from "../application/campaign";
import type { CampaignRepository } from "../ports/campaign-repository";

export function aCampaignDraft(overrides: Partial<CampaignDraft> = {}): CampaignDraft {
  return {
    name: "Soldes de fin d'année",
    slug: "soldes-fin-annee",
    kind: "sale",
    discountType: "percentage",
    value: 30,
    scope: "all",
    targetIds: [],
    excludedProductIds: [],
    fixedPrices: {},
    startsAt: new Date("2026-12-01T00:00:00+01:00"),
    endsAt: new Date("2026-12-31T23:59:59+01:00"),
    priority: 0,
    enabled: true,
    badgeLabel: "-30 %",
    intro: "",
    bannerId: null,
    mobileBannerId: null,
    showInMenu: true,
    showCountdown: true,
    showInAnnouncementBar: false,
    announcementText: "",
    seoTitle: null,
    seoDescription: null,
    seoImageId: null,
    ...overrides,
  };
}

export class InMemoryCampaignRepository implements CampaignRepository {
  readonly campaigns = new Map<string, Campaign & { deleted: boolean }>();
  private sequence = 0;

  constructor(private readonly now: () => Date = () => new Date(0)) {}

  given(draft: CampaignDraft, id = `c${++this.sequence}`): string {
    this.campaigns.set(id, { ...draft, id, updatedAt: this.now(), deleted: false });
    return id;
  }

  private alive(): Campaign[] {
    return [...this.campaigns.values()].filter((campaign) => !campaign.deleted);
  }

  async activeRules(at: Date): Promise<PricingRule[]> {
    return this.alive().filter((campaign) => campaignStatus(campaign, at) === "active").map(toPricingRule);
  }

  async upcomingRules(at: Date): Promise<PricingRule[]> {
    return this.alive()
      .filter((campaign) => ["active", "scheduled"].includes(campaignStatus(campaign, at)))
      .map(toPricingRule);
  }

  async list(): Promise<Campaign[]> {
    return this.alive();
  }

  async findById(id: string): Promise<Campaign | null> {
    const campaign = this.campaigns.get(id);
    return campaign && !campaign.deleted ? campaign : null;
  }

  async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    return [...this.campaigns.values()].some((campaign) => campaign.slug === slug && campaign.id !== exceptId);
  }

  async create(draft: CampaignDraft): Promise<string> {
    return this.given(draft);
  }

  async update(id: string, draft: CampaignDraft): Promise<void> {
    this.campaigns.set(id, { ...draft, id, updatedAt: this.now(), deleted: false });
  }

  async softDelete(id: string): Promise<void> {
    const campaign = this.campaigns.get(id);
    if (campaign) campaign.deleted = true;
  }

  async nextBoundaryAfter(at: Date): Promise<Date | null> {
    const bounds = this.alive()
      .filter((campaign) => campaign.enabled)
      .flatMap((campaign) => [campaign.startsAt, campaign.endsAt])
      .filter((bound) => bound > at)
      .sort((a, b) => a.getTime() - b.getTime());
    return bounds[0] ?? null;
  }
}

// The real ComputeDisplayPrice over in-memory campaigns, for the other modules' unit tests (the cart and the
// order must show the same price as the card).
export function inMemoryDisplayPricing(deps: ConstructorParameters<typeof CampaignDisplayPricing>[0]): DisplayPricing {
  return new CampaignDisplayPricing(deps);
}
