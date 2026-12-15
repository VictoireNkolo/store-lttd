import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnect, scheduledTasks } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

async function clean() {
  await prisma.orderStatusHistory.deleteMany();
  await prisma.orderLine.deleteMany();
  await prisma.order.deleteMany();
  await prisma.contactMessage.deleteMany();
  await prisma.auditLogEntry.deleteMany();
  await prisma.oneTimeToken.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  await prisma.role.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.partner.deleteMany();
  await prisma.partnerCategory.deleteMany();
  await prisma.ambassador.deleteMany();
  await prisma.award.deleteMany();
  await prisma.deliveryZone.deleteMany();
  await prisma.page.deleteMany();
  await prisma.product.deleteMany();
  await prisma.series.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.sizeChart.deleteMany();
  await prisma.media.deleteMany();
}

function anOrder(reference: string, createdAt: Date) {
  return {
    reference,
    customerName: "Arnaud Mbarga",
    customerPhone: "237677123456",
    customerEmail: "arnaud@example.com",
    fulfillment: "delivery" as const,
    zoneName: "Douala",
    address: "Carrefour Tam-tam",
    subtotal: 20_000,
    discount: 0,
    total: 20_000,
    customerNote: "Appeler avant",
    whatsAppMessage: "Bonjour, commande",
    utmSource: { utm_source: "facebook" },
    createdAt,
  };
}

function aMedia(id: string, createdAt: Date) {
  return { id, originalName: `${id}.png`, mime: "image/png", sizeKb: 10, createdAt };
}

describe("scheduled tasks against PostgreSQL", () => {
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await disconnect();
  });

  describe("retention", () => {
    it("[D12] anonymizes the orders older than 3 years, keeps their amounts and lines, and does it once", async () => {
      const old = await prisma.order.create({
        data: {
          ...anOrder("LTDD-200101-0001", daysAgo(3 * 365 + 40)),
          lines: { create: { position: 1, variantId: "v1", productId: "p1", productRef: "T-01", productName: "T-shirt", brandName: "LTDD", color: "Noir", size: "M", quantity: 1, unitPrice: 20_000, basePrice: 20_000 } },
          history: { create: { status: "submitted", note: "Client : Arnaud" } },
        },
      });
      const recent = await prisma.order.create({ data: anOrder("LTDD-261201-0001", daysAgo(10)) });

      expect(await scheduledTasks.anonymizeOrders.execute()).toEqual({ anonymized: 1 });
      expect(await scheduledTasks.anonymizeOrders.execute()).toEqual({ anonymized: 0 });

      const stored = await prisma.order.findUniqueOrThrow({ where: { id: old.id }, include: { lines: true, history: true } });
      expect(stored).toMatchObject({ customerName: "Client anonymisé", customerPhone: "", customerEmail: null, address: "", customerNote: "", whatsAppMessage: "", total: 20_000, reference: "LTDD-200101-0001" });
      expect(stored.utmSource).toBeNull();
      expect(stored.anonymizedAt).not.toBeNull();
      expect(stored.lines).toHaveLength(1);
      expect(stored.history[0]?.note).toBeNull();
      expect(await prisma.order.findUniqueOrThrow({ where: { id: recent.id } })).toMatchObject({ customerName: "Arnaud Mbarga", anonymizedAt: null });
    });

    it("[D12] purges the contact messages and the journal entries older than 12 months", async () => {
      const message = (key: string, createdAt: Date) => ({ reference: `MSG-${key}`, idempotencyKey: key, name: "Mireille", subject: "Autre", message: "Bonjour", createdAt });
      await prisma.contactMessage.createMany({ data: [message("old", daysAgo(400)), message("recent", daysAgo(100))] });
      await prisma.auditLogEntry.createMany({ data: [{ action: "x.old", module: "x", createdAt: daysAgo(400) }, { action: "x.recent", module: "x", createdAt: daysAgo(100) }] });

      expect(await scheduledTasks.purgeContactMessages.execute()).toEqual({ purged: 1 });
      expect(await scheduledTasks.purgeAuditLog.execute()).toEqual({ purged: 1 });

      expect((await prisma.contactMessage.findMany()).map((row) => row.idempotencyKey)).toEqual(["recent"]);
      expect((await prisma.auditLogEntry.findMany({ orderBy: { createdAt: "asc" } })).map((row) => row.action)).toEqual(["x.recent", "contactMessage.purged", "audit.purged"]);
    });

    it("[BO-01.3] removes expired sessions and spent or expired links, and keeps the live ones", async () => {
      const role = await prisma.role.create({ data: { code: "admin", name: "Admin", permissions: {} } });
      const user = await prisma.user.create({ data: { name: "Awa", email: "awa@example.com", passwordHash: "x", roleId: role.id } });
      const session = (id: string, expiresIn: number, idleDays: number) => ({ id, userId: user.id, expiresAt: new Date(Date.now() + expiresIn * DAY_MS), lastActivityAt: daysAgo(idleDays) });
      await prisma.session.createMany({ data: [session("expired", -1, 0), session("idle", 5, 2), session("live", 5, 0)] });
      const token = (hash: string, expiresIn: number, used: boolean) => ({ userId: user.id, purpose: "passwordReset" as const, tokenHash: hash, expiresAt: new Date(Date.now() + expiresIn * DAY_MS), usedAt: used ? new Date() : null });
      await prisma.oneTimeToken.createMany({ data: [token("expired", -1, false), token("used", 1, true), token("pending", 1, false)] });

      expect(await scheduledTasks.purgeExpiredCredentials.execute()).toEqual({ sessions: 2, tokens: 2 });
      expect((await prisma.session.findMany()).map((row) => row.id)).toEqual(["live"]);
      expect((await prisma.oneTimeToken.findMany()).map((row) => row.tokenHash)).toEqual(["pending"]);
    });
  });

  describe("trash", () => {
    it("[BO-03.4] purges what was trashed more than 30 days ago, with its dependants, and keeps the rest restorable", async () => {
      const category = await prisma.partnerCategory.create({ data: { slug: "sponsors", name: "Sponsors" } });
      const partner = (slug: string, deletedAt: Date | null) => ({ slug, name: slug, categoryId: category.id, deletedAt });
      await prisma.partner.createMany({ data: [partner("gone", daysAgo(31)), partner("restorable", daysAgo(5)), partner("live", null)] });
      await prisma.campaign.create({
        data: { name: "Soldes", slug: "soldes", discountType: "percentage", value: 10, startsAt: daysAgo(90), endsAt: daysAgo(60), deletedAt: daysAgo(45), targets: { create: { targetId: "c1" } }, prices: { create: { itemId: "p1", price: 5_000 } } },
      });
      await prisma.deliveryZone.create({ data: { name: "Douala", deletedAt: daysAgo(40) } });

      const report = await scheduledTasks.purgeTrash.execute();

      expect(report).toMatchObject({ partners: 1, campaigns: 1, delivery: 1 });
      expect((await prisma.partner.findMany({ orderBy: { slug: "asc" } })).map((row) => row.slug)).toEqual(["live", "restorable"]);
      expect(await prisma.campaign.count()).toBe(0);
      expect(await prisma.campaignTarget.count()).toBe(0);
      expect(await prisma.campaignPrice.count()).toBe(0);
      expect(await prisma.deliveryZone.count()).toBe(0);
      expect(await prisma.auditLogEntry.count({ where: { action: "trash.purged" } })).toBe(1);
    });

    it("keeps a trashed brand that a live product still depends on, and purges it once nothing depends on it", async () => {
      const chart = await prisma.sizeChart.create({ data: { slug: "adult", name: "Adultes", sizes: ["S"] } });
      const brand = await prisma.brand.create({ data: { name: "Ancienne", slug: "ancienne", deletedAt: daysAgo(60) } });
      const product = await prisma.product.create({ data: { ref: "T-01", slug: "t-shirt", name: "T-shirt", brandId: brand.id, basePrice: 10_000, sizeChartId: chart.id } });

      expect((await scheduledTasks.purgeTrash.execute()).catalog).toBe(0);
      expect(await prisma.brand.count()).toBe(1);

      await prisma.product.delete({ where: { id: product.id } });
      expect((await scheduledTasks.purgeTrash.execute()).catalog).toBe(1);
      expect(await prisma.brand.count()).toBe(0);
    });

    it("purges the media that no content uses any more, never one that is used, nor a recent upload", async () => {
      const category = await prisma.partnerCategory.create({ data: { slug: "sponsors", name: "Sponsors" } });
      await prisma.media.createMany({ data: [aMedia("used", daysAgo(200)), aMedia("orphan", daysAgo(200)), aMedia("of-trashed", daysAgo(200)), aMedia("fresh", daysAgo(2))] });
      await prisma.partner.create({ data: { slug: "live", name: "Live", categoryId: category.id, logoDarkId: "used" } });
      await prisma.partner.create({ data: { slug: "gone", name: "Gone", categoryId: category.id, logoDarkId: "of-trashed", deletedAt: daysAgo(31) } });

      const report = await scheduledTasks.purgeTrash.execute();

      expect(report).toMatchObject({ partners: 1, media: 2 });
      expect((await prisma.media.findMany({ orderBy: { id: "asc" } })).map((row) => row.id)).toEqual(["fresh", "used"]);
    });

    it("keeps the media of a trashed item during the 30 days, so that a restoration finds its images", async () => {
      const category = await prisma.partnerCategory.create({ data: { slug: "sponsors", name: "Sponsors" } });
      await prisma.media.create({ data: aMedia("logo", daysAgo(200)) });
      await prisma.partner.create({ data: { slug: "trashed", name: "Trashed", categoryId: category.id, logoDarkId: "logo", deletedAt: daysAgo(3) } });

      expect((await scheduledTasks.purgeTrash.execute()).media).toBe(0);
      expect(await prisma.media.count()).toBe(1);
    });
  });

  describe("expiry reports", () => {
    it("[BO-06.4] [BO-06.5] counts the partners and the consents that ended in the last two days", async () => {
      const category = await prisma.partnerCategory.create({ data: { slug: "sponsors", name: "Sponsors" } });
      await prisma.partner.createMany({
        data: [
          { slug: "just-ended", name: "A", categoryId: category.id, endsAt: daysAgo(1) },
          { slug: "long-ended", name: "B", categoryId: category.id, endsAt: daysAgo(30) },
          { slug: "running", name: "C", categoryId: category.id, endsAt: new Date(Date.now() + 5 * DAY_MS) },
        ],
      });
      const ambassador = (slug: string, consentEndDate: Date, status: "published" | "draft" = "published") => ({ slug, name: slug, consentEndDate, status });
      await prisma.ambassador.createMany({ data: [ambassador("just-ended", daysAgo(1)), ambassador("soon", new Date(Date.now() + 10 * DAY_MS)), ambassador("later", new Date(Date.now() + 90 * DAY_MS)), ambassador("draft-soon", new Date(Date.now() + 10 * DAY_MS), "draft")] });

      expect(await scheduledTasks.checkPartnerExpiry.execute()).toEqual({ ended: 1 });
      expect(await scheduledTasks.checkConsentExpiry.execute()).toEqual({ ended: 1, endingSoon: 1 });
    });
  });
});
