import { uniqueIds, type TrashPurge, type TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Trashed campaigns are deleted with their targets, exclusions and fixed prices (cascade).
export class PrismaCampaignTrash implements TrashSource {
  readonly name = "campaigns";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<TrashPurge> {
    const rows = await this.client.campaign.findMany({ where: { deletedAt: { lt: cutoff } }, select: { id: true, bannerId: true, mobileBannerId: true, seoImageId: true } });
    const { count } = await this.client.campaign.deleteMany({ where: { id: { in: rows.map((row) => row.id) } } });
    return { purged: count, mediaIds: uniqueIds(rows.flatMap((row) => uniqueIds(row.bannerId, row.mobileBannerId, row.seoImageId))) };
  }
}
