import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { CampaignReferenceStore } from "../ports/campaign-reference-store";
import type { CampaignCatalogReferences } from "../ports/catalog-references";
import type { Campaign } from "./campaign";

type Dependencies = { store: CampaignReferenceStore; auditLog: AuditLog };
type References = Pick<Campaign, "targetIds" | "excludedProductIds" | "fixedPrices">;

function snapshot(references: References): Record<string, unknown> {
  return { targetIds: references.targetIds, excludedProductIds: references.excludedProductIds, fixedPrices: references.fixedPrices };
}

// A dead identifier has no effect on a price, but it clutters the campaign: it is removed. A campaign left without
// any target is kept as it is (never disabled silently) and flagged in the administration (`hasNoTargetLeft`).
export class RemoveDeletedCatalogItems implements CampaignCatalogReferences {
  constructor(private readonly deps: Dependencies) {}

  async removeDeletedItems(input: { itemIds: readonly string[]; actorId: string | null }): Promise<{ cleanedCampaigns: number }> {
    const deleted = new Set(input.itemIds);
    if (deleted.size === 0) return { cleanedCampaigns: 0 };
    const affected = await this.deps.store.referencing([...deleted]);
    if (affected.length === 0) return { cleanedCampaigns: 0 };

    await this.deps.store.removeReferences([...deleted]);
    for (const campaign of affected) {
      const after: References = {
        targetIds: campaign.targetIds.filter((id) => !deleted.has(id)),
        excludedProductIds: campaign.excludedProductIds.filter((id) => !deleted.has(id)),
        fixedPrices: Object.fromEntries(Object.entries(campaign.fixedPrices).filter(([id]) => !deleted.has(id))),
      };
      await this.deps.auditLog.record({
        userId: input.actorId,
        action: "campaign.deletedTargetsRemoved",
        module: "campaigns",
        entityType: "Campaign",
        entityId: campaign.id,
        before: snapshot(campaign),
        after: snapshot(after),
      });
    }
    return { cleanedCampaigns: affected.length };
  }
}
