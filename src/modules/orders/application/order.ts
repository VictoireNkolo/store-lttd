import { DomainError } from "@/shared/kernel/errors";

export const ORDER_STATUSES = ["submitted", "confirmed", "preparing", "delivered", "cancelled", "expired"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type FulfillmentMode = "delivery" | "pickup";

// Life cycle of docs/back-office/09 §1. `expired` is set by the scheduled task only.
const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  submitted: ["confirmed", "cancelled", "expired"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
  expired: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function manualTransitions(from: OrderStatus): OrderStatus[] {
  return TRANSITIONS[from].filter((status) => status !== "expired");
}

export type OrderLine = {
  id?: string;
  variantId: string;
  productId: string;
  productRef: string;
  productName: string;
  brandName: string;
  color: string;
  size: string;
  quantity: number;
  // Frozen at submission (docs/commun/02 §4): never recomputed afterwards.
  unitPrice: number;
  basePrice: number;
  campaignId: string | null;
  campaignName: string | null;
};

export type OrderCustomer = { name: string; phone: string; email: string | null };
export type OrderFulfillment = { mode: FulfillmentMode; zoneId: string | null; zoneName: string | null; address: string };
export type OrderTotals = { subtotal: number; discount: number; deliveryFee: number | null; total: number };

export type OrderHistoryEntry = { status: OrderStatus; changedAt: Date; authorId: string | null; authorName: string | null; note: string | null };

export type Order = OrderTotals & {
  id: string;
  reference: string;
  customer: OrderCustomer;
  fulfillment: OrderFulfillment;
  lines: OrderLine[];
  customerNote: string;
  internalNote: string;
  whatsAppMessage: string;
  status: OrderStatus;
  stockReserved: boolean;
  utmSource: Record<string, string> | null;
  createdAt: Date;
  history: OrderHistoryEntry[];
};

// Subtotal at the reference prices, discount, then the delivery fee apart (docs/front-office/06 §2).
// A fee "à confirmer" (null) is not added: the message then says "+ livraison".
export function computeTotals(lines: readonly Pick<OrderLine, "quantity" | "unitPrice" | "basePrice">[], deliveryFee: number | null): OrderTotals {
  const subtotal = lines.reduce((sum, line) => sum + line.basePrice * line.quantity, 0);
  const itemsTotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  return { subtotal, discount: subtotal - itemsTotal, deliveryFee, total: itemsTotal + (deliveryFee ?? 0) };
}

export function stockMoves(lines: readonly Pick<OrderLine, "variantId" | "quantity">[]): { variantId: string; quantity: number }[] {
  const byVariant = new Map<string, number>();
  for (const line of lines) byVariant.set(line.variantId, (byVariant.get(line.variantId) ?? 0) + line.quantity);
  return [...byVariant].map(([variantId, quantity]) => ({ variantId, quantity }));
}

export class OrderNotFound extends DomainError {
  constructor() {
    super("NOT_FOUND", "Order not found.");
  }
}

export class TransitionNotAllowed extends DomainError {
  constructor(
    readonly from: OrderStatus,
    readonly to: OrderStatus,
  ) {
    super("TRANSITION_NOT_ALLOWED", `An order cannot go from ${from} to ${to}.`);
  }
}

export type ShortLine = { variantId: string; productName: string; color: string; size: string; requested: number; available: number };

export class InsufficientStock extends DomainError {
  constructor(readonly lines: ShortLine[]) {
    super("INSUFFICIENT_STOCK", `Insufficient stock for ${lines.length} line(s).`);
  }
}

// Fees and quantities are adjustable before confirmation only (BO-09.4).
export class OrderNotAdjustable extends DomainError {
  constructor() {
    super("ORDER_NOT_ADJUSTABLE", "Only an order to confirm can be adjusted.");
  }
}

export class InvalidAdjustment extends DomainError {
  constructor() {
    super("INVALID_ADJUSTMENT", "Quantities must be whole numbers from 0 to 99, with at least one line left.");
  }
}
