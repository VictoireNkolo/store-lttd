import type { TrashedRecord } from "@/shared/kernel/trash-bin";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { Ambassador } from "../../application/ambassador";
import type { AmbassadorTrash } from "../../ports/ambassador-trash";
import { toAmbassador } from "./prisma-ambassador-repository";

// The ambassadors in logical deletion (BO-03.4). An ambassador restored `asHidden` comes back hidden.
export class PrismaAmbassadorTrashStore implements AmbassadorTrash {
  constructor(private readonly client: TransactionClient) {}

  async listTrashed(): Promise<TrashedRecord<Ambassador>[]> {
    const rows = await this.client.ambassador.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" } });
    return rows.map((row) => ({ record: toAmbassador(row), deletedAt: row.deletedAt as Date }));
  }

  async findTrashed(id: string): Promise<TrashedRecord<Ambassador> | null> {
    const row = await this.client.ambassador.findFirst({ where: { id, deletedAt: { not: null } } });
    return row ? { record: toAmbassador(row), deletedAt: row.deletedAt as Date } : null;
  }

  async restore(id: string, actorId: string, options: { asHidden: boolean }): Promise<void> {
    await this.client.ambassador.update({ where: { id }, data: { deletedAt: null, updatedBy: actorId, ...(options.asHidden ? { status: "hidden" } : {}) } });
  }
}
