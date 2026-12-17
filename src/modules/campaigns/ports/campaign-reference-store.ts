import type { Campaign } from "../application/campaign";

// Right-hand port: the campaigns, trashed ones included, whose targets, exclusions or fixed prices name catalog items.
export interface CampaignReferenceStore {
  referencing(itemIds: readonly string[]): Promise<Campaign[]>;
  removeReferences(itemIds: readonly string[]): Promise<void>;
  disable(campaignIds: readonly string[]): Promise<void>;
}
