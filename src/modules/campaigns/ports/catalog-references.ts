// Public port of the campaigns module for the catalog (BO-05 §7): a product, category, brand, series or variant
// deleted for good (trash purge, deleted variant) leaves the targets, exclusions and fixed prices of every campaign,
// trashed ones included. Called inside the caller's transaction; one journal entry per campaign cleaned. A campaign
// left without any target (or fixed price) is deactivated in the same transaction (decision of 17 Dec 2026).
export type CatalogReferencesCleanup = { cleanedCampaigns: number; deactivatedCampaigns: number };

export interface CampaignCatalogReferences {
  removeDeletedItems(input: { itemIds: readonly string[]; actorId: string | null }): Promise<CatalogReferencesCleanup>;
}
