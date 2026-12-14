// Public port of the campaigns module for the storefront (campaign page, menu entry, announcement bar,
// home banner, "En promotion" filter) and the dashboard. Statuses and prices are computed, never stored.

// Tag of every cached page that shows a price or a campaign: invalidated by each campaign write.
export const CAMPAIGNS_CACHE_TAG = "campaigns";

export type ShowcaseCampaign = {
  id: string;
  name: string;
  slug: string;
  kind: "sale" | "promotion" | "flash";
  status: "scheduled" | "active";
  badgeLabel: string;
  intro: string;
  startsAt: Date;
  endsAt: Date;
  bannerId: string | null;
  mobileBannerId: string | null;
  showInMenu: boolean;
  showCountdown: boolean;
  showInAnnouncementBar: boolean;
  announcementText: string;
  seoTitle: string | null;
  seoDescription: string | null;
  seoImageId: string | null;
};

export interface CampaignShowcase {
  // Active campaigns now, highest priority first.
  active(): Promise<ShowcaseCampaign[]>;
  // Active and scheduled campaigns, by start date (dashboard).
  activeAndUpcoming(): Promise<ShowcaseCampaign[]>;
  activeBySlug(slug: string): Promise<ShowcaseCampaign | null>;
  // Published products to which this campaign gives their displayed price now (FO-05: "uniquement les produits remisés").
  discountedProductIds(campaignId: string): Promise<string[]>;
  // Seconds before the next start or end of a campaign, capped: the `revalidate` of a page showing prices.
  secondsUntilNextChange(maxSeconds: number): Promise<number>;
}
