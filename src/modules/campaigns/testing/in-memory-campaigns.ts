import { CampaignDisplayPricing } from "../application/campaign-display-pricing";
import type { DisplayPricing } from "../ports/display-pricing";
import { campaignStatus, hasNoTargetLeft, toPricingRule, type Campaign, type CampaignDraft, type PricingRule } from "../application/campaign";
import type { TrashedRecord, TrashStore } from "@/shared/kernel/trash-bin";
import type { CampaignReferenceStore } from "../ports/campaign-reference-store";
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

export class InMemoryCampaignRepository implements CampaignRepository, CampaignReferenceStore, TrashStore<Campaign> {
  readonly campaigns = new Map<string, Campaign & { deleted: boolean; deletedAt?: Date }>();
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
    if (campaign) Object.assign(campaign, { deleted: true, deletedAt: this.now() });
  }

  async listTrashed(): Promise<TrashedRecord<Campaign>[]> {
    return [...this.campaigns.values()].filter((campaign) => campaign.deleted).map((campaign) => ({ record: campaign, deletedAt: campaign.deletedAt ?? this.now() }));
  }

  async findTrashed(id: string): Promise<TrashedRecord<Campaign> | null> {
    return (await this.listTrashed()).find((item) => item.record.id === id) ?? null;
  }

  async restore(id: string, _actorId: string, options: { asHidden: boolean }): Promise<void> {
    const campaign = this.campaigns.get(id);
    if (!campaign) return;
    Object.assign(campaign, { deleted: false, deletedAt: undefined, enabled: options.asHidden ? false : campaign.enabled });
  }

  async referencing(itemIds: readonly string[]): Promise<Campaign[]> {
    const named = (campaign: Campaign) => [...campaign.targetIds, ...campaign.excludedProductIds, ...Object.keys(campaign.fixedPrices)];
    return [...this.campaigns.values()].filter((campaign) => named(campaign).some((id) => itemIds.includes(id))).map((campaign) => structuredClone(campaign));
  }

  async removeReferences(itemIds: readonly string[]): Promise<void> {
    for (const campaign of this.campaigns.values()) {
      Object.assign(campaign, {
        targetIds: campaign.targetIds.filter((id) => !itemIds.includes(id)),
        excludedProductIds: campaign.excludedProductIds.filter((id) => !itemIds.includes(id)),
        fixedPrices: Object.fromEntries(Object.entries(campaign.fixedPrices).filter(([id]) => !itemIds.includes(id))),
      });
    }
  }

  async disableLeftWithoutTarget(campaignIds: readonly string[]): Promise<string[]> {
    const disabled: string[] = [];
    for (const id of campaignIds) {
      const campaign = this.campaigns.get(id);
      if (!campaign?.enabled || !hasNoTargetLeft(campaign)) continue;
      campaign.enabled = false;
      disabled.push(id);
    }
    return disabled;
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
