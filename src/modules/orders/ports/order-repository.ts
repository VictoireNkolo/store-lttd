import type { Order, OrderCustomer, OrderFulfillment, OrderHistoryEntry, OrderLine, OrderStatus, OrderTotals } from "../application/order";

export type NewOrder = OrderTotals & {
  reference: string;
  idempotencyKey: string | null;
  customer: OrderCustomer;
  fulfillment: OrderFulfillment;
  lines: OrderLine[];
  customerNote: string;
  whatsAppMessage: string;
  stockReserved: boolean;
  utmSource: Record<string, string> | null;
  createdAt: Date;
  history: OrderHistoryEntry;
};

export type OrderReceipt = { reference: string; whatsAppMessage: string };

export type OrderUpdate = {
  status?: OrderStatus;
  stockReserved?: boolean;
  internalNote?: string;
  // Adjusted lines (identifiers kept) and the totals recomputed from their frozen prices.
  lines?: OrderLine[];
  totals?: OrderTotals;
};

// Right-hand port of the orders module.
export interface OrderRepository {
  // Atomic counter of the day: two concurrent submissions never get the same number.
  nextReferenceNumber(day: string): Promise<number>;
  findReceiptByIdempotencyKey(key: string): Promise<OrderReceipt | null>;
  create(order: NewOrder): Promise<string>;
  findById(id: string): Promise<Order | null>;
  update(id: string, changes: OrderUpdate, actorId: string | null, history?: OrderHistoryEntry): Promise<void>;
  // Orders still `submitted`, created before the date (scheduled expiry).
  findSubmittedBefore(date: Date): Promise<Order[]>;
}
