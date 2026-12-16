export const CAMPAIGN_KINDS = ["sale", "promotion", "flash"] as const;
export const DISCOUNT_TYPES = ["percentage", "amount", "fixedPrice"] as const;
export const CAMPAIGN_SCOPES = ["all", "categories", "brands", "series", "products", "variants"] as const;

export type CampaignKind = (typeof CAMPAIGN_KINDS)[number];
export type DiscountType = (typeof DISCOUNT_TYPES)[number];
export type CampaignScope = (typeof CAMPAIGN_SCOPES)[number];
export type CampaignStatus = "disabled" | "scheduled" | "active" | "ended";

// What the price computation needs from a campaign (docs/commun/02 §6).
export type PricingRule = {
  id: string;
  name: string;
  badgeLabel: string;
  startsAt: Date;
  endsAt: Date;
  enabled: boolean;
  priority: number;
  discountType: DiscountType;
  // Percent for `percentage`, FCFA for `amount`; unused for `fixedPrice`.
  value: number;
  scope: CampaignScope;
  // Identifiers of categories, brands, series, products or variants, according to the scope.
  targetIds: readonly string[];
  excludedProductIds: readonly string[];
  // Fixed prices by product or variant identifier (`fixedPrice` only).
  fixedPrices: Readonly<Record<string, number>>;
};

// Every editable field of the campaign form (docs/back-office/06 §1).
export type CampaignDraft = {
  name: string;
  slug: string;
  kind: CampaignKind;
  discountType: DiscountType;
  value: number;
  scope: CampaignScope;
  targetIds: string[];
  excludedProductIds: string[];
  fixedPrices: Record<string, number>;
  startsAt: Date;
  endsAt: Date;
  priority: number;
  enabled: boolean;
  badgeLabel: string;
  intro: string;
  bannerId: string | null;
  mobileBannerId: string | null;
  showInMenu: boolean;
  showCountdown: boolean;
  showInAnnouncementBar: boolean;
  announcementText: string;
  seoTitle: string | null;
  seoDescription: string | null;
  // 1200 × 630 share image (docs/back-office/07 §6).
  seoImageId: string | null;
};

export type Campaign = CampaignDraft & { id: string; updatedAt: Date };

// Computed, never entered (docs/commun/02 §2): the bounds are inclusive.
export function campaignStatus(campaign: Pick<PricingRule, "enabled" | "startsAt" | "endsAt">, now: Date): CampaignStatus {
  if (!campaign.enabled) return "disabled";
  if (now < campaign.startsAt) return "scheduled";
  if (now <= campaign.endsAt) return "active";
  return "ended";
}

// « Cibles supprimées »: every target (or every fixed price) was a catalog item deleted since. The form refuses such a
// campaign; it only happens after the clean-up of deleted items, and the administration flags it.
export function hasNoTargetLeft(campaign: Pick<CampaignDraft, "scope" | "targetIds" | "discountType" | "fixedPrices">): boolean {
  if (campaign.scope !== "all" && campaign.targetIds.length === 0) return true;
  return campaign.discountType === "fixedPrice" && Object.keys(campaign.fixedPrices).length === 0;
}

export function isActive(campaign: Pick<PricingRule, "enabled" | "startsAt" | "endsAt">, now: Date): boolean {
  return campaignStatus(campaign, now) === "active";
}

export function toPricingRule(campaign: Campaign): PricingRule {
  return {
    id: campaign.id,
    name: campaign.name,
    badgeLabel: campaign.badgeLabel,
    startsAt: campaign.startsAt,
    endsAt: campaign.endsAt,
    enabled: campaign.enabled,
    priority: campaign.priority,
    discountType: campaign.discountType,
    value: campaign.value,
    scope: campaign.scope,
    targetIds: campaign.targetIds,
    excludedProductIds: campaign.excludedProductIds,
    fixedPrices: campaign.fixedPrices,
  };
}
