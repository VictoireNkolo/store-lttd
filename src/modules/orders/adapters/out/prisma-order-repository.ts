import type { Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { Order, OrderHistoryEntry, OrderLine } from "../../application/order";
import type { NewOrder, OrderReceipt, OrderRepository, OrderUpdate } from "../../ports/order-repository";

export const ORDER_WITH_DETAILS = {
  lines: { orderBy: { position: "asc" } },
  history: { orderBy: { changedAt: "asc" } },
} as const satisfies Prisma.OrderInclude;

export type OrderRow = Prisma.OrderGetPayload<{ include: typeof ORDER_WITH_DETAILS }>;

function toUtm(value: Prisma.JsonValue | null): Record<string, string> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

export function toDomain(row: OrderRow): Order {
  return {
    id: row.id,
    reference: row.reference,
    customer: { name: row.customerName, phone: row.customerPhone, email: row.customerEmail },
    fulfillment: { mode: row.fulfillment, zoneId: row.zoneId, zoneName: row.zoneName, address: row.address },
    lines: row.lines.map((line) => ({
      id: line.id,
      variantId: line.variantId,
      productId: line.productId,
      productRef: line.productRef,
      productName: line.productName,
      brandName: line.brandName,
      color: line.color,
      size: line.size,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      basePrice: line.basePrice,
      campaignId: line.campaignId,
      campaignName: line.campaignName,
    })),
    subtotal: row.subtotal,
    discount: row.discount,
    deliveryFee: row.deliveryFee,
    total: row.total,
    customerNote: row.customerNote,
    internalNote: row.internalNote,
    whatsAppMessage: row.whatsAppMessage,
    status: row.status,
    stockReserved: row.stockReserved,
    utmSource: toUtm(row.utmSource),
    createdAt: row.createdAt,
    history: row.history.map((entry) => ({ status: entry.status, changedAt: entry.changedAt, authorId: entry.authorId, authorName: entry.authorName, note: entry.note })),
  };
}

function lineData(line: OrderLine, position: number) {
  return {
    position,
    variantId: line.variantId,
    productId: line.productId,
    productRef: line.productRef,
    productName: line.productName,
    brandName: line.brandName,
    color: line.color,
    size: line.size,
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    basePrice: line.basePrice,
    campaignId: line.campaignId,
    campaignName: line.campaignName,
  };
}

function historyData(entry: OrderHistoryEntry) {
  return { status: entry.status, changedAt: entry.changedAt, authorId: entry.authorId, authorName: entry.authorName, note: entry.note };
}

export class PrismaOrderRepository implements OrderRepository {
  constructor(private readonly client: TransactionClient) {}

  // One upsert holding the row lock until the end of the transaction: concurrent submissions queue on it.
  async nextReferenceNumber(day: string): Promise<number> {
    const rows = await this.client.$queryRaw<{ lastValue: number }[]>`
      INSERT INTO "OrderReferenceCounter" ("day", "lastValue") VALUES (${day}, 1)
      ON CONFLICT ("day") DO UPDATE SET "lastValue" = "OrderReferenceCounter"."lastValue" + 1
      RETURNING "lastValue"`;
    const value = rows[0]?.lastValue;
    if (value === undefined) throw new Error("The order reference counter returned no value.");
    return Number(value);
  }

  async findReceiptByIdempotencyKey(key: string): Promise<OrderReceipt | null> {
    return this.client.order.findUnique({ where: { idempotencyKey: key }, select: { reference: true, whatsAppMessage: true } });
  }

  async create(order: NewOrder): Promise<string> {
    const row = await this.client.order.create({
      data: {
        reference: order.reference,
        idempotencyKey: order.idempotencyKey,
        customerName: order.customer.name,
        customerPhone: order.customer.phone,
        customerEmail: order.customer.email,
        fulfillment: order.fulfillment.mode,
        zoneId: order.fulfillment.zoneId,
        zoneName: order.fulfillment.zoneName,
        address: order.fulfillment.address,
        subtotal: order.subtotal,
        discount: order.discount,
        deliveryFee: order.deliveryFee,
        total: order.total,
        customerNote: order.customerNote,
        whatsAppMessage: order.whatsAppMessage,
        stockReserved: order.stockReserved,
        utmSource: order.utmSource ?? undefined,
        createdAt: order.createdAt,
        lines: { create: order.lines.map(lineData) },
        history: { create: [historyData(order.history)] },
      },
      select: { id: true },
    });
    return row.id;
  }

  async findById(id: string): Promise<Order | null> {
    const row = await this.client.order.findUnique({ where: { id }, include: ORDER_WITH_DETAILS });
    return row ? toDomain(row) : null;
  }

  async update(id: string, changes: OrderUpdate, actorId: string | null, history?: OrderHistoryEntry): Promise<void> {
    if (changes.lines) {
      const keptIds = changes.lines.flatMap((line) => (line.id ? [line.id] : []));
      await this.client.orderLine.deleteMany({ where: { orderId: id, id: { notIn: keptIds } } });
      for (const line of changes.lines) {
        if (line.id) await this.client.orderLine.update({ where: { id: line.id }, data: { quantity: line.quantity } });
      }
    }
    await this.client.order.update({
      where: { id },
      data: {
        ...(changes.status ? { status: changes.status } : {}),
        ...(changes.stockReserved !== undefined ? { stockReserved: changes.stockReserved } : {}),
        ...(changes.internalNote !== undefined ? { internalNote: changes.internalNote } : {}),
        ...(changes.totals ?? {}),
        updatedBy: actorId,
        ...(history ? { history: { create: [historyData(history)] } } : {}),
      },
    });
  }

  async findSubmittedBefore(date: Date): Promise<Order[]> {
    const rows = await this.client.order.findMany({ where: { status: "submitted", createdAt: { lt: date } }, include: ORDER_WITH_DETAILS, orderBy: { createdAt: "asc" }, take: 500 });
    return rows.map(toDomain);
  }
}
