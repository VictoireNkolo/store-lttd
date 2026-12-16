import type { TrashedRecord } from "@/shared/kernel/trash-bin";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { DeliveryZone } from "../../application/delivery";
import type { DeliveryTrash } from "../../ports/delivery-trash";
import { toDeliveryZone } from "./prisma-delivery-repository";

// The delivery zones in logical deletion (BO-03.4). A zone restored `asHidden` comes back hidden.
export class PrismaDeliveryTrashStore implements DeliveryTrash {
  constructor(private readonly client: TransactionClient) {}

  async listTrashed(): Promise<TrashedRecord<DeliveryZone>[]> {
    const rows = await this.client.deliveryZone.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" } });
    return rows.map((row) => ({ record: toDeliveryZone(row), deletedAt: row.deletedAt as Date }));
  }

  async findTrashed(id: string): Promise<TrashedRecord<DeliveryZone> | null> {
    const row = await this.client.deliveryZone.findFirst({ where: { id, deletedAt: { not: null } } });
    return row ? { record: toDeliveryZone(row), deletedAt: row.deletedAt as Date } : null;
  }

  async restore(id: string, actorId: string, options: { asHidden: boolean }): Promise<void> {
    await this.client.deliveryZone.update({ where: { id }, data: { deletedAt: null, updatedBy: actorId, ...(options.asHidden ? { status: "hidden" } : {}) } });
  }
}
