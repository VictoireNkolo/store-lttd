import type { TrashedRecord } from "@/shared/kernel/trash-bin";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { Award } from "../../application/award";
import type { AwardTrash } from "../../ports/award-trash";
import { toAward } from "./prisma-award-repository";

// The awards in logical deletion (BO-03.4). An award restored `asHidden` comes back hidden.
export class PrismaAwardTrashStore implements AwardTrash {
  constructor(private readonly client: TransactionClient) {}

  async listTrashed(): Promise<TrashedRecord<Award>[]> {
    const rows = await this.client.award.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" } });
    return rows.map((row) => ({ record: toAward(row), deletedAt: row.deletedAt as Date }));
  }

  async findTrashed(id: string): Promise<TrashedRecord<Award> | null> {
    const row = await this.client.award.findFirst({ where: { id, deletedAt: { not: null } } });
    return row ? { record: toAward(row), deletedAt: row.deletedAt as Date } : null;
  }

  async restore(id: string, actorId: string, options: { asHidden: boolean }): Promise<void> {
    await this.client.award.update({ where: { id }, data: { deletedAt: null, updatedBy: actorId, ...(options.asHidden ? { status: "hidden" } : {}) } });
  }
}
