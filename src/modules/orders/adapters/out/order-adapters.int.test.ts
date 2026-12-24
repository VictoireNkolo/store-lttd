import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { campaigns, catalog, delivery, disconnect, orders, settings } from "@/composition-root";
import { aCampaignDraft } from "@/modules/campaigns/testing/in-memory-campaigns";
import { aZoneDraft } from "@/modules/delivery/testing/in-memory-delivery";
import { prisma } from "@/shared/persistence/prisma-client";
import { cleanCommerce, givenCommerceCatalog, givenZones } from "../../../../../tests/integration/commerce-fixtures";
import { InsufficientStock } from "../../application/order";
import type { SubmitOrderInput } from "../../application/submit-order";

const admin = { userId: "integration-admin", name: "Intégration" };
const DAY_MS = 86_400_000;

function currentPeriod() {
  return { startsAt: new Date(Date.now() - DAY_MS), endsAt: new Date(Date.now() + DAY_MS) };
}

async function clean() {
  await cleanCommerce();
  settings.reader.invalidate();
}

function anOrder(variantId: string, zoneId: string, overrides: Partial<SubmitOrderInput> = {}): SubmitOrderInput {
  return {
    lines: [{ variantId, quantity: 1 }],
    customer: { name: "Arnaud Mbarga", phone: "677 12 34 56", email: "" },
    fulfillment: { mode: "delivery", zoneId, address: "Carrefour Tam-tam" },
    customerNote: "",
    idempotencyKey: null,
    utmSource: { utm_source: "facebook" },
    ...overrides,
  };
}

describe("delivery and order adapters against PostgreSQL", () => {
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await disconnect();
  });

  describe("delivery", () => {
    it("[BO-09.7] saves zones and options; the checkout only offers published zones and enabled modes", async () => {
      const { zoneId } = await delivery.saveZone.execute({ actor: admin, zoneId: null, draft: aZoneDraft({ name: "Douala", fee: 2_500 }) });
      await delivery.saveZone.execute({ actor: admin, zoneId: null, draft: aZoneDraft({ name: "Masquée", status: "hidden" }) });
      await delivery.saveOptions.execute({ actor: admin, options: { ...(await delivery.options()), deliveryEnabled: false } });

      const options = await delivery.checkout.options();
      expect(options.zones).toEqual([{ id: zoneId, name: "Douala", fee: 2_500, leadTime: "24 h" }]);
      expect(options.deliveryEnabled).toBe(false);

      await delivery.deleteZone.execute({ actor: admin, zoneId });
      expect((await delivery.checkout.options()).zones).toEqual([]);
    });
  });

  describe("orders", () => {
    it("[FO-06.3] [BO-09.1] saves the order, its frozen lines and its history, with the reference of the message", async () => {
      const catalog = await givenCommerceCatalog();
      const zones = await givenZones();
      await campaigns.save.execute({ actor: admin, campaignId: null, draft: aCampaignDraft(currentPeriod()) });

      const result = await orders.submit.execute(anOrder(catalog.tshirtM.id, zones.center.id));

      expect(result.reference).toMatch(/^CMD-\d{6}-0001$/);
      const saved = await prisma.order.findUniqueOrThrow({ where: { reference: result.reference }, include: { lines: true, history: true } });
      expect(saved).toMatchObject({ status: "submitted", customerPhone: "237677123456", subtotal: 10_000, discount: 3_000, deliveryFee: 1_000, total: 8_000, whatsAppMessage: result.whatsAppMessage });
      expect(saved.lines[0]).toMatchObject({ unitPrice: 7_000, basePrice: 10_000, productRef: "LTDD-TS-010", color: "Noir", size: "M" });
      expect(saved.history).toMatchObject([{ status: "submitted", authorId: null }]);
      expect(saved.utmSource).toEqual({ utm_source: "facebook" });
    });

    it("[BO-05 §7] refuses to delete a variant that an order references, the order keeping its frozen line; deletes an unordered one", async () => {
      const commerce = await givenCommerceCatalog();
      const zones = await givenZones();
      const { reference } = await orders.submit.execute(anOrder(commerce.tshirtM.id, zones.center.id));
      const productId = commerce.tshirtM.productId;

      await expect(catalog.deleteProductVariant.execute({ actor: admin, productId, variantId: commerce.tshirtM.id })).rejects.toMatchObject({ code: "VARIANT_ORDERED", count: 1 });
      await catalog.deleteProductVariant.execute({ actor: admin, productId, variantId: commerce.tshirtL.id });

      expect(await prisma.variant.findUnique({ where: { id: commerce.tshirtM.id } })).not.toBeNull();
      expect(await prisma.variant.findUnique({ where: { id: commerce.tshirtL.id } })).toBeNull();
      expect((await prisma.order.findUniqueOrThrow({ where: { reference }, include: { lines: true } })).lines[0]).toMatchObject({ unitPrice: 10_000, size: "M" });
      expect(await prisma.auditLogEntry.count({ where: { action: "variant.deleted", entityId: commerce.tshirtL.id } })).toBe(1);
    });

    it("gives distinct references to concurrent submissions of the same day", async () => {
      const catalog = await givenCommerceCatalog();
      const zones = await givenZones();

      const results = await Promise.all(Array.from({ length: 8 }, () => orders.submit.execute(anOrder(catalog.tshirtM.id, zones.center.id))));

      const numbers = results.map((result) => result.reference.slice(-4)).sort();
      expect(numbers).toEqual(["0001", "0002", "0003", "0004", "0005", "0006", "0007", "0008"]);
    });

    it("[FO-06.5] replays the same order for the same idempotency key", async () => {
      const catalog = await givenCommerceCatalog();
      const zones = await givenZones();
      const first = await orders.submit.execute(anOrder(catalog.tshirtM.id, zones.center.id, { idempotencyKey: "same-key" }));
      const second = await orders.submit.execute(anOrder(catalog.tshirtM.id, zones.center.id, { idempotencyKey: "same-key" }));

      expect(second).toMatchObject({ reference: first.reference, replayed: true });
      expect(await prisma.order.count()).toBe(1);
    });

    it("[BO-09.2] confirming two orders for the last piece: the second is refused and nothing moves", async () => {
      const catalog = await givenCommerceCatalog();
      const zones = await givenZones();
      const a = await orders.submit.execute(anOrder(catalog.tshirtL.id, zones.center.id));
      const b = await orders.submit.execute(anOrder(catalog.tshirtL.id, zones.center.id));
      const idOf = async (reference: string) => (await prisma.order.findUniqueOrThrow({ where: { reference } })).id;

      await orders.changeStatus.execute({ actor: admin, orderId: await idOf(a.reference), status: "confirmed", note: null });
      await expect(orders.changeStatus.execute({ actor: admin, orderId: await idOf(b.reference), status: "confirmed", note: null })).rejects.toBeInstanceOf(InsufficientStock);

      expect((await prisma.variant.findUniqueOrThrow({ where: { id: catalog.tshirtL.id } })).stock).toBe(0);
      expect((await prisma.order.findUniqueOrThrow({ where: { reference: b.reference } })).status).toBe("submitted");

      await orders.changeStatus.execute({ actor: admin, orderId: await idOf(a.reference), status: "cancelled", note: "Client injoignable" });
      expect((await prisma.variant.findUniqueOrThrow({ where: { id: catalog.tshirtL.id } })).stock).toBe(1);
      const history = await prisma.orderStatusHistory.findMany({ where: { order: { reference: a.reference } }, orderBy: { changedAt: "asc" } });
      expect(history.map((entry) => [entry.status, entry.authorName])).toEqual([
        ["submitted", null],
        ["confirmed", "Intégration"],
        ["cancelled", "Intégration"],
      ]);
    });

    it("[BO-09.9] confirming the order that takes the last piece notifies the readers of the stock module, in the same transaction", async () => {
      const role = await prisma.role.create({ data: { code: "INT_ORDERS_STOCK_READER", name: "Stock", permissions: { stock: "read" } } });
      const reader = await prisma.user.create({ data: { name: "Stock", email: "int-orders-stock@ltdd.test", passwordHash: "x", roleId: role.id } });
      try {
        const catalog = await givenCommerceCatalog();
        const zones = await givenZones();
        const { reference } = await orders.submit.execute(anOrder(catalog.tshirtL.id, zones.center.id));
        const orderId = (await prisma.order.findUniqueOrThrow({ where: { reference } })).id;

        await orders.changeStatus.execute({ actor: admin, orderId, status: "confirmed", note: null });

        const notified = await prisma.adminNotification.findMany({ where: { userId: reader.id } });
        expect(notified.map((row) => [row.kind, row.subjectKey])).toEqual([["stock.soldOut", catalog.tshirtL.id]]);
      } finally {
        await prisma.adminNotification.deleteMany();
        await prisma.user.delete({ where: { id: reader.id } });
        await prisma.role.delete({ where: { id: role.id } });
      }
    });

    it("[BO-09.9] the order is confirmed even when the stock notification fails", async () => {
      const role = await prisma.role.create({ data: { code: "INT_ORDERS_STOCK_READER_2", name: "Stock", permissions: { stock: "read" } } });
      const reader = await prisma.user.create({ data: { name: "Stock", email: "int-orders-stock-2@ltdd.test", passwordHash: "x", roleId: role.id } });
      // The notifications table goes away for the time of the confirmation: every notification insert fails.
      await prisma.$executeRaw`ALTER TABLE "AdminNotification" RENAME TO "AdminNotificationAway"`;
      try {
        const catalog = await givenCommerceCatalog();
        const zones = await givenZones();
        const { reference } = await orders.submit.execute(anOrder(catalog.tshirtL.id, zones.center.id));
        const orderId = (await prisma.order.findUniqueOrThrow({ where: { reference } })).id;

        await orders.changeStatus.execute({ actor: admin, orderId, status: "confirmed", note: null });

        expect((await prisma.order.findUniqueOrThrow({ where: { reference } })).status).toBe("confirmed");
        expect((await prisma.variant.findUniqueOrThrow({ where: { id: catalog.tshirtL.id } })).stock).toBe(0);
      } finally {
        await prisma.$executeRaw`ALTER TABLE "AdminNotificationAway" RENAME TO "AdminNotification"`;
        await prisma.user.delete({ where: { id: reader.id } });
        await prisma.role.delete({ where: { id: role.id } });
      }
    });

    it("[BO-09.4] adjusts quantities and fee: lines kept with their frozen price, totals recomputed", async () => {
      const catalog = await givenCommerceCatalog();
      const zones = await givenZones();
      const { reference } = await orders.submit.execute({ ...anOrder(catalog.tshirtM.id, zones.other.id), lines: [{ variantId: catalog.tshirtM.id, quantity: 2 }, { variantId: catalog.hoodieM.id, quantity: 1 }] });
      const order = await prisma.order.findUniqueOrThrow({ where: { reference }, include: { lines: { orderBy: { position: "asc" } } } });
      expect(order.deliveryFee).toBeNull();

      await orders.adjust.execute({ actor: admin, orderId: order.id, deliveryFee: 3_000, quantities: { [order.lines[0]?.id ?? ""]: 1, [order.lines[1]?.id ?? ""]: 0 } });

      const adjusted = await orders.queries.detail(order.id);
      expect(adjusted?.lines.map((line) => [line.productRef, line.quantity, line.unitPrice])).toEqual([["LTDD-TS-010", 1, 10_000]]);
      expect(adjusted).toMatchObject({ subtotal: 10_000, deliveryFee: 3_000, total: 13_000 });
    });

    it("[BO-09.5] finds an order by phone whatever the typed format, and by reference", async () => {
      const catalog = await givenCommerceCatalog();
      const zones = await givenZones();
      const { reference } = await orders.submit.execute(anOrder(catalog.tshirtM.id, zones.center.id));

      for (const search of ["677123456", "+237 677 12 34 56", "677 12", reference.toLowerCase()]) {
        expect((await orders.queries.list({ status: null, search, page: 1 })).items.map((item) => item.reference)).toEqual([reference]);
      }
      expect((await orders.queries.list({ status: null, search: "699 00 00 00", page: 1 })).total).toBe(0);
    });

    it("[BO-03.2] sorts the list by a white-listed column, in both directions", async () => {
      const catalog = await givenCommerceCatalog();
      const zones = await givenZones();
      const small = await orders.submit.execute(anOrder(catalog.tshirtM.id, zones.center.id));
      const large = await orders.submit.execute(anOrder(catalog.tshirtM.id, zones.center.id, { lines: [{ variantId: catalog.tshirtM.id, quantity: 3 }] }));

      const ascending = await orders.queries.list({ status: null, sort: { field: "total", direction: "asc" }, page: 1 });
      const descending = await orders.queries.list({ status: null, sort: { field: "total", direction: "desc" }, page: 1 });

      expect(ascending.items.map((item) => item.reference)).toEqual([small.reference, large.reference]);
      expect(descending.items.map((item) => item.reference)).toEqual([large.reference, small.reference]);
    });

    it("[BO-09.3] expires the old submitted orders only; [BO-04.1] the dashboard counts them; [BO-04.2] the orders to confirm come oldest first", async () => {
      const catalog = await givenCommerceCatalog();
      const zones = await givenZones();
      const old = await orders.submit.execute(anOrder(catalog.tshirtM.id, zones.center.id));
      const recent = await orders.submit.execute(anOrder(catalog.tshirtM.id, zones.center.id));
      await prisma.order.update({ where: { reference: old.reference }, data: { createdAt: new Date(Date.now() - 8 * DAY_MS) } });

      const now = new Date();
      const before = await orders.queries.dashboard({ dayStart: new Date(now.getTime() - DAY_MS), weekStart: new Date(now.getTime() - 7 * DAY_MS), periodStart: new Date(now.getTime() - 30 * DAY_MS), topProductsSince: new Date(now.getTime() - 30 * DAY_MS), expiringBefore: new Date(now.getTime() - 6 * DAY_MS) });
      expect(before).toMatchObject({ createdToday: 1, toConfirm: 2, expiringSoon: 1 });
      expect(before.oldestToConfirm.map((item) => item.reference)).toEqual([old.reference, recent.reference]);

      const { expired } = await orders.expire.execute();

      expect(expired).toEqual([old.reference]);
      expect((await prisma.order.findUniqueOrThrow({ where: { reference: old.reference } })).status).toBe("expired");
      expect(await orders.queries.countToConfirm()).toBe(1);
    });
  });
});
