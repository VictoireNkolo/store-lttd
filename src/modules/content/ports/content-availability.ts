import type { VisibilityFacts } from "../application/navigation";

// Message of a running campaign for the announcement bar ("Bandeau d'annonce" option of the campaign).
export type CampaignAnnouncement = { id: string; text: string; link: string };

// What exists on the storefront right now (active campaign, published awards, partners, displayable ambassadors).
// Implemented in the composition root by the modules that own those contents.
export interface ContentAvailability {
  facts(): Promise<VisibilityFacts>;
  // Messages of the active campaigns that asked for the bar, highest priority first.
  campaignAnnouncements(): Promise<CampaignAnnouncement[]>;
}
