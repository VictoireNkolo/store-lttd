import type { Campaign } from "../application/campaign";

// Right-hand port: the campaigns, trashed ones included, whose targets, exclusions or fixed prices name catalog items.
export interface CampaignReferenceStore {
  referencing(itemIds: readonly string[]): Promise<Campaign[]>;
  removeReferences(itemIds: readonly string[]): Promise<void>;
  // Disables, among these campaigns, the enabled ones that the store itself finds without any target (scope other than
  // the whole catalog) or without any fixed price (`fixedPrice`), in one conditional write: a campaign saved meanwhile
  // with a live target is left alone. Returns the identifiers actually disabled.
  disableLeftWithoutTarget(campaignIds: readonly string[]): Promise<string[]>;
}
