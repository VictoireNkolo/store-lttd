import type { DeliveryZone as DeliveryZoneRow } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { DEFAULT_DELIVERY_OPTIONS, type DeliveryOptions, type DeliveryZone, type DeliveryZoneDraft } from "../../application/delivery";
import type { DeliveryRepository } from "../../ports/delivery-repository";

const OPTIONS_ID = "default";

export function toDeliveryZone(row: DeliveryZoneRow): DeliveryZone {
  return { id: row.id, name: row.name, fee: row.fee, leadTime: row.leadTime, status: row.status, position: row.position };
}

function toPrisma(draft: DeliveryZoneDraft) {
  return { name: draft.name, fee: draft.fee, leadTime: draft.leadTime, status: draft.status, position: draft.position };
}

export class PrismaDeliveryRepository implements DeliveryRepository {
  constructor(private readonly client: TransactionClient) {}

  async zones(): Promise<DeliveryZone[]> {
    const rows = await this.client.deliveryZone.findMany({ where: { deletedAt: null }, orderBy: [{ position: "asc" }, { name: "asc" }] });
    return rows.map(toDeliveryZone);
  }

  async findZone(id: string): Promise<DeliveryZone | null> {
    const row = await this.client.deliveryZone.findFirst({ where: { id, deletedAt: null } });
    return row ? toDeliveryZone(row) : null;
  }

  async createZone(draft: DeliveryZoneDraft, actorId: string): Promise<string> {
    return (await this.client.deliveryZone.create({ data: { ...toPrisma(draft), createdBy: actorId, updatedBy: actorId }, select: { id: true } })).id;
  }

  async updateZone(id: string, draft: DeliveryZoneDraft, actorId: string): Promise<void> {
    await this.client.deliveryZone.update({ where: { id }, data: { ...toPrisma(draft), updatedBy: actorId } });
  }

  async softDeleteZone(id: string, actorId: string): Promise<void> {
    await this.client.deliveryZone.update({ where: { id }, data: { deletedAt: new Date(), updatedBy: actorId } });
  }

  async options(): Promise<DeliveryOptions> {
    const row = await this.client.deliveryOptions.findUnique({ where: { id: OPTIONS_ID } });
    if (!row) return { ...DEFAULT_DELIVERY_OPTIONS };
    return {
      deliveryEnabled: row.deliveryEnabled,
      pickupEnabled: row.pickupEnabled,
      pickupAddress: row.pickupAddress,
      emailRequired: row.emailRequired,
      addressRequired: row.addressRequired,
      checkoutNotice: row.checkoutNotice,
      cartReassurance: row.cartReassurance,
      confirmationTitle: row.confirmationTitle,
      confirmationLabel: row.confirmationLabel,
      confirmationText: row.confirmationText,
    };
  }

  async saveOptions(options: DeliveryOptions, actorId: string): Promise<void> {
    const data = { ...options, updatedBy: actorId };
    await this.client.deliveryOptions.upsert({ where: { id: OPTIONS_ID }, create: { id: OPTIONS_ID, ...data }, update: data });
  }
}
