import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { Campaign } from "../../application/campaign";
import type { CampaignReferenceStore } from "../../ports/campaign-reference-store";
import { toCampaign, WITH_RULES } from "./prisma-campaign-repository";

export class PrismaCampaignReferenceStore implements CampaignReferenceStore {
  constructor(private readonly client: TransactionClient) {}

  async referencing(itemIds: readonly string[]): Promise<Campaign[]> {
    const ids = [...itemIds];
    const rows = await this.client.campaign.findMany({
      where: { OR: [{ targets: { some: { targetId: { in: ids } } } }, { exclusions: { some: { productId: { in: ids } } } }, { prices: { some: { itemId: { in: ids } } } }] },
      include: WITH_RULES,
    });
    return rows.map(toCampaign);
  }

  async removeReferences(itemIds: readonly string[]): Promise<void> {
    const ids = [...itemIds];
    await this.client.campaignTarget.deleteMany({ where: { targetId: { in: ids } } });
    await this.client.campaignExclusion.deleteMany({ where: { productId: { in: ids } } });
    await this.client.campaignPrice.deleteMany({ where: { itemId: { in: ids } } });
  }

  // One UPDATE … WHERE NOT EXISTS: the condition is checked by the database at the moment of the write.
  async disableLeftWithoutTarget(campaignIds: readonly string[]): Promise<string[]> {
    if (campaignIds.length === 0) return [];
    const rows = await this.client.campaign.updateManyAndReturn({
      where: {
        id: { in: [...campaignIds] },
        enabled: true,
        OR: [
          { scope: { not: "all" }, targets: { none: {} } },
          { discountType: "fixedPrice", prices: { none: {} } },
        ],
      },
      data: { enabled: false },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }
}
