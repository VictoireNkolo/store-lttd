import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { StockLedger } from "@/modules/catalog/ports/orderable-variants";
import type { Clock } from "@/shared/kernel/clock";
import type { OrderRepository } from "../ports/order-repository";
import type { OrderSettings } from "../ports/order-settings";
import { reserveStock } from "./reserve-stock";
import {
  canTransition,
  computeTotals,
  InvalidAdjustment,
  OrderNotAdjustable,
  OrderNotFound,
  stockMoves,
  TransitionNotAllowed,
  type Order,
  type OrderLine,
  type OrderStatus,
} from "./order";

type Actor = { userId: string; name: string };
type Dependencies = { orders: OrderRepository; stock: StockLedger; auditLog: AuditLog; clock: Clock };

async function loadOrder(orders: OrderRepository, orderId: string): Promise<Order> {
  const order = await orders.findById(orderId);
  if (!order) throw new OrderNotFound();
  return order;
}

// Manual change of status (docs/back-office/09 §1). Confirming takes the stock out (ReserveStock, refused with
// InsufficientStock); cancelling an order whose stock is out puts it back. Runs in one transaction.
export class ChangeOrderStatus {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { actor: Actor; orderId: string; status: OrderStatus; note: string | null }): Promise<void> {
    const { orders, stock, auditLog, clock } = this.deps;
    const order = await loadOrder(orders, input.orderId);
    if (input.status === "expired" || !canTransition(order.status, input.status)) throw new TransitionNotAllowed(order.status, input.status);

    let stockReserved = order.stockReserved;
    if (input.status === "confirmed" && !stockReserved) {
      await reserveStock(stock, order.lines);
      stockReserved = true;
    }
    if (input.status === "cancelled" && stockReserved) {
      await stock.release(stockMoves(order.lines));
      stockReserved = false;
    }

    const note = input.note?.trim() || null;
    await orders.update(order.id, { status: input.status, stockReserved }, input.actor.userId, {
      status: input.status,
      changedAt: clock.now(),
      authorId: input.actor.userId,
      authorName: input.actor.name,
      note,
    });
    await auditLog.record({
      userId: input.actor.userId,
      action: "order.statusChanged",
      module: "orders",
      entityType: "Order",
      entityId: order.id,
      before: { reference: order.reference, status: order.status, stockReserved: order.stockReserved },
      after: { reference: order.reference, status: input.status, stockReserved, note },
    });
  }
}

// Fees and quantities before confirmation (BO-09.4): the unit prices stay frozen, the totals are recomputed.
// The WhatsApp message stays the one the customer sent.
export class AdjustOrder {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { actor: Actor; orderId: string; deliveryFee: number | null; quantities: Record<string, number> }): Promise<void> {
    const { orders, auditLog } = this.deps;
    const order = await loadOrder(orders, input.orderId);
    if (order.status !== "submitted") throw new OrderNotAdjustable();
    if (input.deliveryFee !== null && (!Number.isInteger(input.deliveryFee) || input.deliveryFee < 0)) throw new InvalidAdjustment();

    const lines = order.lines
      .map((line) => ({ ...line, quantity: line.id !== undefined && line.id in input.quantities ? (input.quantities[line.id] ?? line.quantity) : line.quantity }))
      .filter((line) => line.quantity !== 0);
    if (lines.length === 0 || lines.some((line) => !Number.isInteger(line.quantity) || line.quantity < 0 || line.quantity > 99)) throw new InvalidAdjustment();

    if (order.stockReserved) await this.moveReservedStock(order.lines, lines);

    const deliveryFee = order.fulfillment.mode === "pickup" ? 0 : input.deliveryFee;
    const totals = computeTotals(lines, deliveryFee);
    await orders.update(order.id, { lines, totals }, input.actor.userId);
    await auditLog.record({
      userId: input.actor.userId,
      action: "order.adjusted",
      module: "orders",
      entityType: "Order",
      entityId: order.id,
      before: { reference: order.reference, deliveryFee: order.deliveryFee, total: order.total, quantities: quantities(order.lines) },
      after: { reference: order.reference, deliveryFee: totals.deliveryFee, total: totals.total, quantities: quantities(lines) },
    });
  }

  // With the stock taken at submission (D2), a changed quantity moves the stock by the difference.
  private async moveReservedStock(before: readonly OrderLine[], after: readonly OrderLine[]): Promise<void> {
    const delta = new Map<string, number>();
    for (const line of before) delta.set(line.variantId, (delta.get(line.variantId) ?? 0) - line.quantity);
    for (const line of after) delta.set(line.variantId, (delta.get(line.variantId) ?? 0) + line.quantity);
    const toReserve = [...delta].filter(([, quantity]) => quantity > 0).map(([variantId, quantity]) => ({ variantId, quantity }));
    const toRelease = [...delta].filter(([, quantity]) => quantity < 0).map(([variantId, quantity]) => ({ variantId, quantity: -quantity }));
    if (toReserve.length > 0) await reserveStock(this.deps.stock, after, toReserve);
    if (toRelease.length > 0) await this.deps.stock.release(toRelease);
  }
}

function quantities(lines: readonly OrderLine[]): Record<string, number> {
  return Object.fromEntries(lines.map((line) => [`${line.productRef} ${line.color} ${line.size}`, line.quantity]));
}

export class SaveInternalNote {
  constructor(private readonly deps: Pick<Dependencies, "orders" | "auditLog">) {}

  async execute(input: { actor: Actor; orderId: string; internalNote: string }): Promise<void> {
    const order = await loadOrder(this.deps.orders, input.orderId);
    const internalNote = input.internalNote.trim();
    await this.deps.orders.update(order.id, { internalNote }, input.actor.userId);
    await this.deps.auditLog.record({
      userId: input.actor.userId,
      action: "order.noteUpdated",
      module: "orders",
      entityType: "Order",
      entityId: order.id,
      before: { internalNote: order.internalNote },
      after: { internalNote },
    });
  }
}

// Scheduled task (docs/commun/01 §7): an order not confirmed after N days (Settings > Commerce) expires (BO-09.3).
export class ExpireOrders {
  constructor(private readonly deps: Dependencies & { settings: OrderSettings }) {}

  async execute(): Promise<{ expired: string[] }> {
    const { orders, stock, auditLog, clock, settings } = this.deps;
    const now = clock.now();
    const { expirationDays } = await settings.get();
    const cutoff = new Date(now.getTime() - expirationDays * 86_400_000);
    const expired: string[] = [];
    for (const order of await orders.findSubmittedBefore(cutoff)) {
      if (order.stockReserved) await stock.release(stockMoves(order.lines));
      await orders.update(order.id, { status: "expired", stockReserved: false }, null, { status: "expired", changedAt: now, authorId: null, authorName: null, note: null });
      await auditLog.record({ userId: null, action: "order.expired", module: "orders", entityType: "Order", entityId: order.id, before: { status: order.status }, after: { reference: order.reference, status: "expired" } });
      expired.push(order.reference);
    }
    return { expired };
  }
}
