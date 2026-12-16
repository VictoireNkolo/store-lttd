// Public port of the campaigns module for the catalog (BO-05 §7): a product, category, brand, series or variant
// deleted for good (trash purge, deleted variant) leaves the targets, exclusions and fixed prices of every campaign,
// trashed ones included. Called inside the caller's transaction; one journal entry per campaign cleaned.
export interface CampaignCatalogReferences {
  removeDeletedItems(input: { itemIds: readonly string[]; actorId: string | null }): Promise<{ cleanedCampaigns: number }>;
}
