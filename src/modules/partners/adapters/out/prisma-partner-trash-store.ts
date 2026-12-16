import type { TrashedRecord } from "@/shared/kernel/trash-bin";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { Partner } from "../../application/partner";
import type { PartnerTrash } from "../../ports/partner-trash";
import { toPartner } from "./prisma-partner-repository";

// The partners in logical deletion (BO-03.4). A partner restored `asHidden` comes back hidden.
export class PrismaPartnerTrashStore implements PartnerTrash {
  constructor(private readonly client: TransactionClient) {}

  async listTrashed(): Promise<TrashedRecord<Partner>[]> {
    const rows = await this.client.partner.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" } });
    return rows.map((row) => ({ record: toPartner(row), deletedAt: row.deletedAt as Date }));
  }

  async findTrashed(id: string): Promise<TrashedRecord<Partner> | null> {
    const row = await this.client.partner.findFirst({ where: { id, deletedAt: { not: null } } });
    return row ? { record: toPartner(row), deletedAt: row.deletedAt as Date } : null;
  }

  async restore(id: string, actorId: string, options: { asHidden: boolean }): Promise<void> {
    await this.client.partner.update({ where: { id }, data: { deletedAt: null, updatedBy: actorId, ...(options.asHidden ? { status: "hidden" } : {}) } });
  }
}
