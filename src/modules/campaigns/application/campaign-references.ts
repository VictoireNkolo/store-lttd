import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { CampaignReferenceStore } from "../ports/campaign-reference-store";
import type { CampaignCatalogReferences, CatalogReferencesCleanup } from "../ports/catalog-references";
import { hasNoTargetLeft, type Campaign } from "./campaign";

type Dependencies = { store: CampaignReferenceStore; auditLog: AuditLog };
type References = Pick<Campaign, "targetIds" | "excludedProductIds" | "fixedPrices">;

function snapshot(references: References): Record<string, unknown> {
  return { targetIds: references.targetIds, excludedProductIds: references.excludedProductIds, fixedPrices: references.fixedPrices };
}

// A dead identifier has no effect on a price, but it clutters the campaign: it is removed. An enabled campaign left
// without any target (or fixed price) is deactivated in the same transaction and journaled with its reason; the
// administration keeps showing it « Cibles supprimées » (`hasNoTargetLeft`). Decision of 17 Dec 2026.
export class RemoveDeletedCatalogItems implements CampaignCatalogReferences {
  constructor(private readonly deps: Dependencies) {}

  async removeDeletedItems(input: { itemIds: readonly string[]; actorId: string | null }): Promise<CatalogReferencesCleanup> {
    const deleted = new Set(input.itemIds);
    if (deleted.size === 0) return { cleanedCampaigns: 0, deactivatedCampaigns: 0 };
    const affected = await this.deps.store.referencing([...deleted]);
    if (affected.length === 0) return { cleanedCampaigns: 0, deactivatedCampaigns: 0 };

    await this.deps.store.removeReferences([...deleted]);
    const leftWithoutTarget: string[] = [];
    for (const campaign of affected) {
      const after: References = {
        targetIds: campaign.targetIds.filter((id) => !deleted.has(id)),
        excludedProductIds: campaign.excludedProductIds.filter((id) => !deleted.has(id)),
        fixedPrices: Object.fromEntries(Object.entries(campaign.fixedPrices).filter(([id]) => !deleted.has(id))),
      };
      await this.record(input.actorId, campaign.id, "campaign.deletedTargetsRemoved", snapshot(campaign), snapshot(after));
      if (campaign.enabled && hasNoTargetLeft({ ...campaign, ...after })) leftWithoutTarget.push(campaign.id);
    }

    // The store confirms the condition when it writes: a campaign saved meanwhile with a live target stays enabled.
    const deactivated = leftWithoutTarget.length > 0 ? await this.deps.store.disableLeftWithoutTarget(leftWithoutTarget) : [];
    for (const id of deactivated) {
      await this.record(input.actorId, id, "campaign.deactivatedTargetsDeleted", { enabled: true }, { enabled: false, reason: "targetsDeleted" });
    }
    return { cleanedCampaigns: affected.length, deactivatedCampaigns: deactivated.length };
  }

  private record(actorId: string | null, campaignId: string, action: string, before: Record<string, unknown>, after: Record<string, unknown>): Promise<void> {
    return this.deps.auditLog.record({ userId: actorId, action, module: "campaigns", entityType: "Campaign", entityId: campaignId, before, after });
  }
}
