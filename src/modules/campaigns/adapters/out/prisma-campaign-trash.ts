import type { TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Trashed campaigns are deleted with their targets, exclusions and fixed prices (cascade).
export class PrismaCampaignTrash implements TrashSource {
  readonly name = "campaigns";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<number> {
    const { count } = await this.client.campaign.deleteMany({ where: { deletedAt: { lt: cutoff } } });
    return count;
  }
}
