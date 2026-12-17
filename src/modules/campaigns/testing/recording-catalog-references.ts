import type { CampaignCatalogReferences, CatalogReferencesCleanup } from "../ports/catalog-references";

// Double of the campaigns' public port for the catalog's unit tests: records the deleted items it is told about and
// answers that `cleanedCampaigns` campaigns named them.
export class RecordingCatalogReferences implements CampaignCatalogReferences {
  readonly calls: { itemIds: string[]; actorId: string | null }[] = [];

  constructor(private readonly cleanedCampaigns = 0) {}

  async removeDeletedItems(input: { itemIds: readonly string[]; actorId: string | null }): Promise<CatalogReferencesCleanup> {
    this.calls.push({ itemIds: [...input.itemIds], actorId: input.actorId });
    return { cleanedCampaigns: this.cleanedCampaigns, deactivatedCampaigns: 0 };
  }
}
