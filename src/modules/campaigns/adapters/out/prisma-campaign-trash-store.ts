import type { TrashedRecord } from "@/shared/kernel/trash-bin";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { Campaign } from "../../application/campaign";
import type { CampaignTrash } from "../../ports/campaign-trash";
import { toCampaign, WITH_RULES } from "./prisma-campaign-repository";

// The campaigns in logical deletion (BO-03.4). A campaign restored `asHidden` comes back disabled.
export class PrismaCampaignTrashStore implements CampaignTrash {
  constructor(private readonly client: TransactionClient) {}

  async listTrashed(): Promise<TrashedRecord<Campaign>[]> {
    const rows = await this.client.campaign.findMany({ where: { deletedAt: { not: null } }, include: WITH_RULES, orderBy: { deletedAt: "desc" } });
    return rows.map((row) => ({ record: toCampaign(row), deletedAt: row.deletedAt as Date }));
  }

  async findTrashed(id: string): Promise<TrashedRecord<Campaign> | null> {
    const row = await this.client.campaign.findFirst({ where: { id, deletedAt: { not: null } }, include: WITH_RULES });
    return row ? { record: toCampaign(row), deletedAt: row.deletedAt as Date } : null;
  }

  async restore(id: string, actorId: string, options: { asHidden: boolean }): Promise<void> {
    await this.client.campaign.update({ where: { id }, data: { deletedAt: null, updatedBy: actorId, ...(options.asHidden ? { enabled: false } : {}) } });
  }
}
