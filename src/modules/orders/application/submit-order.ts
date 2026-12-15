import type { StockLedger } from "@/modules/catalog/ports/orderable-variants";
import type { CheckoutDelivery } from "@/modules/delivery/ports/checkout-delivery";
import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { Clock } from "@/shared/kernel/clock";
import { DomainError } from "@/shared/kernel/errors";
import type { OrderRepository } from "../ports/order-repository";
import type { OrderSettings } from "../ports/order-settings";
import { computeTotals, type FulfillmentMode, type OrderLine } from "./order";
import { formatOrderReference, referenceDay } from "./order-reference";
import { normalizeCameroonPhone } from "./phone";
import { reserveStock } from "./reserve-stock";
import type { CartRequestLine, CartVerification, VerifyCart, VerifiedLine } from "./verify-cart";
import { buildWhatsAppMessage, whatsAppUrls, type WhatsAppLabels } from "./whatsapp-message";

// Decision D2 (docs/commun/07 §2): the stock leaves at the confirmation by default, or at the submission.
export type StockMoment = "confirmation" | "submission";

export type SubmitOrderInput = {
  lines: CartRequestLine[];
  customer: { name: string; phone: string; email: string };
  fulfillment: { mode: FulfillmentMode; zoneId: string | null; address: string };
  customerNote: string;
  idempotencyKey: string | null;
  utmSource: Record<string, string> | null;
};

export type SubmittedOrder = { reference: string; whatsAppMessage: string; whatsAppUrl: string; whatsAppWebUrl: string; replayed: boolean };

export type CustomerField = "name" | "phone" | "email" | "mode" | "zone" | "address";

export class OrderingUnavailable extends DomainError {
  constructor() {
    super("ORDERING_UNAVAILABLE", "The WhatsApp number of the shop is not configured.");
  }
}

export class InvalidCustomerDetails extends DomainError {
  constructor(readonly fields: CustomerField[]) {
    super("INVALID_CUSTOMER_DETAILS", `Invalid customer details: ${fields.join(", ")}.`);
  }
}

export class CartNotValid extends DomainError {
  constructor(readonly verification: CartVerification) {
    super("CART_NOT_VALID", "The cart changed: some lines are unavailable or exceed the stock.");
  }
}

type Dependencies = {
  verifyCart: VerifyCart;
  delivery: CheckoutDelivery;
  settings: OrderSettings;
  orders: OrderRepository;
  stock: StockLedger;
  auditLog: AuditLog;
  clock: Clock;
  labels: WhatsAppLabels;
  stockMoment: StockMoment;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toOrderLine(line: VerifiedLine): OrderLine {
  return {
    variantId: line.variantId,
    productId: line.productId,
    productRef: line.productRef,
    productName: line.productName,
    brandName: line.brandName,
    color: line.color,
    size: line.size,
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    basePrice: line.referencePrice,
    campaignId: line.campaignId,
    campaignName: line.campaignName,
  };
}

// SubmitOrder (docs/front-office/06 §4): prices recomputed by the server and frozen, stock checked, reference
// generated, order saved BEFORE the WhatsApp message is returned, with the same reference. Runs in one transaction.
export class SubmitOrder {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: SubmitOrderInput): Promise<SubmittedOrder> {
    const settings = await this.deps.settings.get();
    if (!settings.whatsAppNumber.trim()) throw new OrderingUnavailable();
    const urls = (message: string) => whatsAppUrls(settings.whatsAppNumber.trim(), message);

    if (input.idempotencyKey) {
      const existing = await this.deps.orders.findReceiptByIdempotencyKey(input.idempotencyKey);
      if (existing) {
        const link = urls(existing.whatsAppMessage);
        return { reference: existing.reference, whatsAppMessage: existing.whatsAppMessage, whatsAppUrl: link.app, whatsAppWebUrl: link.web, replayed: true };
      }
    }

    const { customer, fulfillment } = await this.checkCustomer(input);
    await this.deps.stock.holdVariants(input.lines.map((line) => line.variantId));
    const verification = await this.deps.verifyCart.execute(input.lines);
    if (!verification.valid) throw new CartNotValid(verification);

    const lines = verification.lines.map(toOrderLine);
    const totals = computeTotals(lines, fulfillment.fee);
    const now = this.deps.clock.now();
    const day = referenceDay(now);
    const reference = formatOrderReference(settings.referencePrefix, day, await this.deps.orders.nextReferenceNumber(day));
    const customerNote = input.customerNote.trim();
    const whatsAppMessage = buildWhatsAppMessage({ reference, customer, fulfillment, lines, totals, customerNote }, this.deps.labels, settings);

    const reserveNow = this.deps.stockMoment === "submission";
    if (reserveNow) await reserveStock(this.deps.stock, lines);

    const orderId = await this.deps.orders.create({
      reference,
      idempotencyKey: input.idempotencyKey,
      customer,
      fulfillment: { mode: fulfillment.mode, zoneId: fulfillment.zoneId, zoneName: fulfillment.zoneName, address: fulfillment.address },
      lines,
      ...totals,
      customerNote,
      whatsAppMessage,
      stockReserved: reserveNow,
      utmSource: input.utmSource,
      createdAt: now,
      history: { status: "submitted", changedAt: now, authorId: null, authorName: null, note: null },
    });
    await this.deps.auditLog.record({ userId: null, action: "order.submitted", module: "orders", entityType: "Order", entityId: orderId, after: { reference, total: totals.total } });

    const link = urls(whatsAppMessage);
    return { reference, whatsAppMessage, whatsAppUrl: link.app, whatsAppWebUrl: link.web, replayed: false };
  }

  private async checkCustomer(input: SubmitOrderInput) {
    const options = await this.deps.delivery.options();
    const fields: CustomerField[] = [];
    const name = input.customer.name.trim();
    const phone = normalizeCameroonPhone(input.customer.phone);
    const email = input.customer.email.trim();
    if (!name) fields.push("name");
    if (!phone) fields.push("phone");
    if ((options.emailRequired && !email) || (email && !EMAIL.test(email))) fields.push("email");

    const mode = input.fulfillment.mode;
    const modeEnabled = mode === "delivery" ? options.deliveryEnabled : options.pickupEnabled;
    if (!modeEnabled) fields.push("mode");
    const zone = mode === "delivery" ? options.zones.find((candidate) => candidate.id === input.fulfillment.zoneId) : undefined;
    if (mode === "delivery" && !zone) fields.push("zone");
    const address = mode === "delivery" ? input.fulfillment.address.trim() : "";
    if (mode === "delivery" && options.addressRequired && !address) fields.push("address");
    if (fields.length > 0 || !phone) throw new InvalidCustomerDetails(fields);

    return {
      customer: { name, phone, email: email || null },
      fulfillment: {
        mode,
        zoneId: zone?.id ?? null,
        zoneName: zone?.name ?? null,
        address,
        // Pickup is free; a zone without fee is "à confirmer" (null).
        fee: mode === "pickup" ? 0 : (zone?.fee ?? null),
      },
    };
  }
}
