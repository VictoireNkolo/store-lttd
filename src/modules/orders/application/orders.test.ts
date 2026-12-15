import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { aCampaignDraft, inMemoryDisplayPricing, InMemoryCampaignRepository } from "@/modules/campaigns/testing/in-memory-campaigns";
import { aFakeProduct, aFakeVariant, InMemoryCommerceCatalog } from "@/modules/catalog/testing/in-memory-commerce-catalog";
import { aZoneDraft, inMemoryCheckoutDelivery, InMemoryDeliveryRepository } from "@/modules/delivery/testing/in-memory-delivery";
import { getMessages } from "@/shared/i18n/messages";
import { fixedClock } from "@/shared/kernel/clock";
import { FakeOrderSettings, InMemoryOrderRepository } from "../testing/in-memory-orders";
import { InsufficientStock, InvalidAdjustment, OrderNotAdjustable, TransitionNotAllowed, manualTransitions } from "./order";
import { AdjustOrder, ChangeOrderStatus, ExpireOrders, SaveInternalNote } from "./order-admin";
import { CartNotValid, InvalidCustomerDetails, OrderingUnavailable, SubmitOrder, type StockMoment, type SubmitOrderInput } from "./submit-order";
import { VerifyCart } from "./verify-cart";

// The cart must show the same price as the card: these tests run the real ComputeDisplayPrice behind the port.
const NOW = new Date("2026-12-12T10:00:00+01:00");
const actor = { userId: "u1", name: "Gérante" };

function setup(options: { stockMoment?: StockMoment; now?: Date } = {}) {
  const clock = fixedClock(options.now ?? NOW);
  const catalog = new InMemoryCommerceCatalog(
    [aFakeProduct({ id: "p1" }), aFakeProduct({ id: "p2", ref: "LTDD-HD-001", slug: "hoodie", name: "Hoodie Horloges", basePrice: 20_000, seriesId: "horloges" }), aFakeProduct({ id: "p3", ref: "LTDD-CA-001", name: "Casquette", available: false })],
    [
      aFakeVariant({ id: "v1", productId: "p1", stock: 5 }),
      aFakeVariant({ id: "v2", productId: "p2", colorName: "Vert", size: "M", stock: 2 }),
      aFakeVariant({ id: "v3", productId: "p3", stock: 4 }),
      aFakeVariant({ id: "v4", productId: "p1", size: "XS", stock: 0 }),
    ],
  );
  const campaigns = new InMemoryCampaignRepository(() => NOW);
  campaigns.given(aCampaignDraft({ scope: "series", targetIds: ["bandeau"] }), "c1");
  const pricing = inMemoryDisplayPricing({ catalog, campaigns, clock });
  const deliveryRepository = new InMemoryDeliveryRepository();
  deliveryRepository.given(aZoneDraft(), "z-center");
  deliveryRepository.given(aZoneDraft({ name: "Autre ville", fee: null, leadTime: "À confirmer", position: 4 }), "z-other");
  const delivery = inMemoryCheckoutDelivery(deliveryRepository);
  const orders = new InMemoryOrderRepository();
  const settings = new FakeOrderSettings();
  const auditLog = new InMemoryAuditLog();
  const verifyCart = new VerifyCart({ catalog, pricing, delivery });
  const submitDeps = {
    verifyCart,
    delivery,
    settings,
    orders,
    stock: catalog,
    auditLog,
    clock,
    labels: getMessages().commerce.whatsApp,
    stockMoment: options.stockMoment ?? ("confirmation" as StockMoment),
  };
  const submit = new SubmitOrder(submitDeps);
  const adminDeps = { orders, stock: catalog, auditLog, clock };
  return { catalog, pricing, deliveryRepository, orders, settings, auditLog, verifyCart, submit, submitDeps, adminDeps, clock };
}

function anOrderInput(overrides: Partial<SubmitOrderInput> = {}): SubmitOrderInput {
  return {
    lines: [
      { variantId: "v1", quantity: 2 },
      { variantId: "v2", quantity: 1 },
    ],
    customer: { name: "Arnaud Mbarga", phone: "+237 677 12 34 56", email: "" },
    fulfillment: { mode: "delivery", zoneId: "z-center", address: "Carrefour Tam-tam" },
    customerNote: "",
    idempotencyKey: null,
    utmSource: null,
    ...overrides,
  };
}

describe("VerifyCart", () => {
  it("[FO-06.2] returns the server prices: reference, displayed price of the campaign and totals", async () => {
    const { verifyCart } = setup();
    const result = await verifyCart.execute([
      { variantId: "v1", quantity: 2 },
      { variantId: "v2", quantity: 1 },
    ]);

    expect(result.lines.map((line) => [line.variantId, line.referencePrice, line.unitPrice, line.badgeLabel, line.lineTotal])).toEqual([
      ["v1", 10_000, 7_000, "-30 %", 14_000],
      ["v2", 20_000, 20_000, null, 20_000],
    ]);
    expect(result).toMatchObject({ subtotal: 40_000, discount: 6_000, itemsTotal: 34_000, valid: true });
  });

  it("[FO-06.1] caps the quantity to the stock and flags the line", async () => {
    const { verifyCart } = setup();
    const result = await verifyCart.execute([{ variantId: "v2", quantity: 3 }]);

    expect(result.lines[0]).toMatchObject({ requestedQuantity: 3, quantity: 2, maxQuantity: 2, issue: "insufficientStock" });
    expect(result.valid).toBe(false);
  });

  it("[FO-06.5] flags a sold-out variant, a product no longer orderable and an unknown variant", async () => {
    const { verifyCart } = setup();
    const result = await verifyCart.execute([
      { variantId: "v4", quantity: 1 },
      { variantId: "v3", quantity: 1 },
      { variantId: "gone", quantity: 1 },
    ]);

    expect(result.lines.map((line) => [line.variantId, line.issue, line.quantity])).toEqual([
      ["v4", "unavailable", 0],
      ["v3", "unavailable", 0],
    ]);
    expect(result.missingVariantIds).toEqual(["gone"]);
    expect(result.valid).toBe(false);
  });

  it("quotes the delivery fee and the total of the chosen reception mode", async () => {
    const { verifyCart } = setup();
    const lines = [{ variantId: "v1", quantity: 1 }];

    expect((await verifyCart.execute(lines, { mode: "delivery", zoneId: "z-center" })).quote).toEqual({ mode: "delivery", zoneChosen: true, deliveryFee: 1_000, total: 8_000 });
    expect((await verifyCart.execute(lines, { mode: "delivery", zoneId: "z-other" })).quote).toEqual({ mode: "delivery", zoneChosen: true, deliveryFee: null, total: 7_000 });
    expect((await verifyCart.execute(lines, { mode: "delivery", zoneId: null })).quote?.zoneChosen).toBe(false);
    expect((await verifyCart.execute(lines, { mode: "pickup", zoneId: null })).quote).toEqual({ mode: "pickup", zoneChosen: true, deliveryFee: 0, total: 7_000 });
  });

  it("merges the lines of a same variant and refuses an empty cart", async () => {
    const { verifyCart } = setup();
    const merged = await verifyCart.execute([
      { variantId: "v1", quantity: 1 },
      { variantId: "v1", quantity: 2 },
    ]);
    expect(merged.lines).toHaveLength(1);
    expect(merged.lines[0]?.quantity).toBe(3);
    expect((await verifyCart.execute([])).valid).toBe(false);
  });
});

describe("SubmitOrder", () => {
  it("[FO-06.3] [BO-09.1] saves a submitted order with the same reference as the message", async () => {
    const { submit, orders, auditLog } = setup();
    const result = await submit.execute(anOrderInput());

    expect(result.reference).toBe("CMD-261212-0001");
    const order = orders.byReference(result.reference);
    expect(order).toMatchObject({ status: "submitted", whatsAppMessage: result.whatsAppMessage });
    expect(order?.history).toEqual([{ status: "submitted", changedAt: NOW, authorId: null, authorName: null, note: null }]);
    expect(result.whatsAppMessage).toContain("Référence : CMD-261212-0001");
    expect(result.whatsAppUrl).toBe(`https://wa.me/237679175746?text=${encodeURIComponent(result.whatsAppMessage)}`);
    expect(auditLog.actions()).toEqual(["order.submitted"]);
  });

  it("holds the ordered variants before reading them, so that none can be deleted while the order is saved", async () => {
    const { submit, catalog } = setup();

    await submit.execute(anOrderInput());

    expect(catalog.heldVariantIds).toEqual(["v1", "v2"]);
  });

  it("[FO-06.4] freezes the server prices in the lines: a later campaign change never alters the order", async () => {
    const { submit, orders } = setup();
    const { reference } = await submit.execute(anOrderInput());
    const order = orders.byReference(reference);

    expect(order?.lines.map((line) => [line.productRef, line.unitPrice, line.basePrice, line.campaignId])).toEqual([
      ["LTDD-TS-010", 7_000, 10_000, "c1"],
      ["LTDD-HD-001", 20_000, 20_000, null],
    ]);
    expect(order).toMatchObject({ subtotal: 40_000, discount: 6_000, deliveryFee: 1_000, total: 35_000 });
    expect(order?.customer.phone).toBe("237677123456");
  });

  it("numbers the orders of the day one after the other, with the prefix of the settings", async () => {
    const { submit, settings } = setup();
    settings.values.referencePrefix = "LTDD";
    await submit.execute(anOrderInput({ lines: [{ variantId: "v1", quantity: 1 }] }));
    const second = await submit.execute(anOrderInput({ lines: [{ variantId: "v1", quantity: 1 }] }));

    expect(second.reference).toBe("LTDD-261212-0002");
  });

  it("[FO-06.5] refuses to order while the WhatsApp number is not configured, and saves nothing", async () => {
    const { submit, settings, orders } = setup();
    settings.values.whatsAppNumber = "";

    await expect(submit.execute(anOrderInput())).rejects.toBeInstanceOf(OrderingUnavailable);
    expect(orders.orders.size).toBe(0);
  });

  it("[FO-06.5] refuses a cart with an unavailable line: no local reference, nothing saved", async () => {
    const { submit, orders } = setup();

    await expect(submit.execute(anOrderInput({ lines: [{ variantId: "v4", quantity: 1 }] }))).rejects.toBeInstanceOf(CartNotValid);
    await expect(submit.execute(anOrderInput({ lines: [{ variantId: "v2", quantity: 5 }] }))).rejects.toBeInstanceOf(CartNotValid);
    expect(orders.orders.size).toBe(0);
  });

  it("checks the customer details: name, Cameroonian phone, zone and address of a delivery", async () => {
    const { submit } = setup();
    const error = await submit
      .execute(anOrderInput({ customer: { name: " ", phone: "12345", email: "bad" }, fulfillment: { mode: "delivery", zoneId: "nope", address: "" } }))
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(InvalidCustomerDetails);
    expect((error as InvalidCustomerDetails).fields).toEqual(["name", "phone", "email", "zone", "address"]);
  });

  it("requires the e-mail when the delivery settings say so", async () => {
    const { submit, deliveryRepository } = setup();
    deliveryRepository.givenOptions({ emailRequired: true });

    await expect(submit.execute(anOrderInput())).rejects.toMatchObject({ fields: ["email"] });
  });

  it("[BO-09.7] refuses a disabled reception mode", async () => {
    const { submit, deliveryRepository } = setup();
    deliveryRepository.givenOptions({ deliveryEnabled: false });

    await expect(submit.execute(anOrderInput())).rejects.toMatchObject({ fields: ["mode"] });
  });

  it("[BO-09.7] a zone « à confirmer » keeps the fee open and says so in the message", async () => {
    const { submit, orders } = setup();
    const { reference, whatsAppMessage } = await submit.execute(anOrderInput({ fulfillment: { mode: "delivery", zoneId: "z-other", address: "Bafoussam" } }));

    expect(orders.byReference(reference)).toMatchObject({ deliveryFee: null, total: 34_000 });
    expect(whatsAppMessage).toContain("Livraison : À confirmer");
  });

  it("a pickup is free and needs no address", async () => {
    const { submit, orders } = setup();
    const { reference } = await submit.execute(anOrderInput({ fulfillment: { mode: "pickup", zoneId: null, address: "" } }));

    expect(orders.byReference(reference)).toMatchObject({ deliveryFee: 0, total: 34_000, fulfillment: { mode: "pickup", zoneId: null } });
  });

  it("[FO-06.5] a double click with the same idempotency key creates a single order", async () => {
    const { submit, orders } = setup();
    const first = await submit.execute(anOrderInput({ idempotencyKey: "key-1" }));
    const second = await submit.execute(anOrderInput({ idempotencyKey: "key-1" }));

    expect(second).toMatchObject({ reference: first.reference, whatsAppMessage: first.whatsAppMessage, replayed: true });
    expect(orders.orders.size).toBe(1);
  });

  it("leaves the stock untouched at submission by default (decision D2)", async () => {
    const { submit, catalog, orders } = setup();
    const { reference } = await submit.execute(anOrderInput());

    expect(catalog.stockOf("v1")).toBe(5);
    expect(orders.byReference(reference)?.stockReserved).toBe(false);
  });

  it("takes the stock out at submission when decision D2 says so", async () => {
    const { submit, catalog, orders } = setup({ stockMoment: "submission" });
    const { reference } = await submit.execute(anOrderInput());

    expect(catalog.stockOf("v1")).toBe(3);
    expect(orders.byReference(reference)?.stockReserved).toBe(true);
  });
});

describe("order administration", () => {
  async function submitted(context: ReturnType<typeof setup>, input = anOrderInput()) {
    const { reference } = await context.submit.execute(input);
    const order = context.orders.byReference(reference);
    if (!order) throw new Error("order not saved");
    return order;
  }

  it("lists the manual transitions of the life cycle", () => {
    expect(manualTransitions("submitted")).toEqual(["confirmed", "cancelled"]);
    expect(manualTransitions("confirmed")).toEqual(["preparing", "cancelled"]);
    expect(manualTransitions("preparing")).toEqual(["delivered", "cancelled"]);
    expect(manualTransitions("delivered")).toEqual([]);
    expect(manualTransitions("expired")).toEqual([]);
  });

  it("[BO-09.2] confirming decrements the stock; [BO-09.1] each change is historized with its author", async () => {
    const context = setup();
    const order = await submitted(context);
    await new ChangeOrderStatus(context.adminDeps).execute({ actor, orderId: order.id, status: "confirmed", note: "Client joint" });

    expect(context.catalog.stockOf("v1")).toBe(3);
    expect(context.catalog.stockOf("v2")).toBe(1);
    const saved = await context.orders.findById(order.id);
    expect(saved).toMatchObject({ status: "confirmed", stockReserved: true });
    expect(saved?.history.at(-1)).toEqual({ status: "confirmed", changedAt: NOW, authorId: "u1", authorName: "Gérante", note: "Client joint" });
    expect(context.auditLog.entries.at(-1)).toMatchObject({ action: "order.statusChanged", before: { status: "submitted" }, after: { status: "confirmed" } });
  });

  it("[BO-09.2] refuses the confirmation when the stock became insufficient, with the lines concerned", async () => {
    const context = setup();
    const order = await submitted(context);
    const variant = context.catalog.variantsById.get("v2");
    if (variant) variant.stock = 0;

    const error = await new ChangeOrderStatus(context.adminDeps).execute({ actor, orderId: order.id, status: "confirmed", note: null }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(InsufficientStock);
    expect((error as InsufficientStock).lines).toEqual([{ variantId: "v2", productName: "Hoodie Horloges", color: "Vert", size: "M", requested: 1, available: 0 }]);
    expect(context.catalog.stockOf("v1")).toBe(5);
    expect((await context.orders.findById(order.id))?.status).toBe("submitted");
  });

  it("[BO-09.2] cancelling a confirmed order puts the stock back", async () => {
    const context = setup();
    const order = await submitted(context);
    const change = new ChangeOrderStatus(context.adminDeps);
    await change.execute({ actor, orderId: order.id, status: "confirmed", note: null });
    await change.execute({ actor, orderId: order.id, status: "cancelled", note: null });

    expect(context.catalog.stockOf("v1")).toBe(5);
    expect(await context.orders.findById(order.id)).toMatchObject({ status: "cancelled", stockReserved: false });
  });

  it("follows confirmed → preparing → delivered and refuses a jump or a manual expiry", async () => {
    const context = setup();
    const order = await submitted(context);
    const change = new ChangeOrderStatus(context.adminDeps);

    await expect(change.execute({ actor, orderId: order.id, status: "delivered", note: null })).rejects.toBeInstanceOf(TransitionNotAllowed);
    await expect(change.execute({ actor, orderId: order.id, status: "expired", note: null })).rejects.toBeInstanceOf(TransitionNotAllowed);
    await change.execute({ actor, orderId: order.id, status: "confirmed", note: null });
    await change.execute({ actor, orderId: order.id, status: "preparing", note: null });
    await change.execute({ actor, orderId: order.id, status: "delivered", note: null });

    expect((await context.orders.findById(order.id))?.history.map((entry) => entry.status)).toEqual(["submitted", "confirmed", "preparing", "delivered"]);
    expect(context.catalog.stockOf("v1")).toBe(3);
  });

  it("[BO-09.4] adjusts the fee and the quantities before confirmation: frozen unit prices, totals recomputed", async () => {
    const context = setup();
    const order = await submitted(context);
    const [first, second] = order.lines;
    await new AdjustOrder(context.adminDeps).execute({ actor, orderId: order.id, deliveryFee: 1_500, quantities: { [first?.id ?? ""]: 1, [second?.id ?? ""]: 0 } });

    const saved = await context.orders.findById(order.id);
    expect(saved?.lines.map((line) => [line.productRef, line.quantity, line.unitPrice])).toEqual([["LTDD-TS-010", 1, 7_000]]);
    expect(saved).toMatchObject({ subtotal: 10_000, discount: 3_000, deliveryFee: 1_500, total: 8_500, whatsAppMessage: order.whatsAppMessage });
    expect(context.auditLog.entries.at(-1)).toMatchObject({ action: "order.adjusted", before: { total: 35_000 }, after: { total: 8_500 } });
  });

  it("[BO-09.4] refuses to adjust a confirmed order, or to remove every line", async () => {
    const context = setup();
    const order = await submitted(context);
    const adjust = new AdjustOrder(context.adminDeps);
    const allZero = Object.fromEntries(order.lines.map((line) => [line.id ?? "", 0]));

    await expect(adjust.execute({ actor, orderId: order.id, deliveryFee: 0, quantities: allZero })).rejects.toBeInstanceOf(InvalidAdjustment);
    await new ChangeOrderStatus(context.adminDeps).execute({ actor, orderId: order.id, status: "confirmed", note: null });
    await expect(adjust.execute({ actor, orderId: order.id, deliveryFee: 0, quantities: {} })).rejects.toBeInstanceOf(OrderNotAdjustable);
  });

  it("moves the reserved stock by the difference when the stock was taken at submission", async () => {
    const context = setup({ stockMoment: "submission" });
    const order = await submitted(context);
    const first = order.lines[0];
    await new AdjustOrder(context.adminDeps).execute({ actor, orderId: order.id, deliveryFee: 1_000, quantities: { [first?.id ?? ""]: 4 } });

    expect(context.catalog.stockOf("v1")).toBe(1);
    await expect(new AdjustOrder(context.adminDeps).execute({ actor, orderId: order.id, deliveryFee: 1_000, quantities: { [first?.id ?? ""]: 9 } })).rejects.toBeInstanceOf(InsufficientStock);
  });

  it("saves the internal note and journals it", async () => {
    const context = setup();
    const order = await submitted(context);
    await new SaveInternalNote(context.adminDeps).execute({ actor, orderId: order.id, internalNote: " Rappeler demain " });

    expect((await context.orders.findById(order.id))?.internalNote).toBe("Rappeler demain");
    expect(context.auditLog.actions().at(-1)).toBe("order.noteUpdated");
  });

  it("[BO-09.3] expires the orders not confirmed after the delay of the settings, and only those", async () => {
    const context = setup({ now: new Date("2026-12-01T10:00:00+01:00") });
    const old = await submitted(context);
    const confirmedOld = await submitted(context);
    await new ChangeOrderStatus(context.adminDeps).execute({ actor, orderId: confirmedOld.id, status: "confirmed", note: null });
    const later = { ...context.adminDeps, clock: fixedClock(new Date("2026-12-08T10:00:01+01:00")) };
    const recent = await new SubmitOrder({ ...context.submitDeps, clock: later.clock }).execute(anOrderInput());

    const { expired } = await new ExpireOrders({ ...later, settings: context.settings }).execute();

    expect(expired).toEqual([old.reference]);
    const saved = await context.orders.findById(old.id);
    expect(saved?.status).toBe("expired");
    expect(saved?.history.at(-1)).toMatchObject({ status: "expired", authorId: null });
    expect(context.orders.byReference(recent.reference)?.status).toBe("submitted");
    expect((await context.orders.findById(confirmedOld.id))?.status).toBe("confirmed");
  });
});
