import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { catalog, disconnect, notifications, scheduledTasks } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaNotificationRepository } from "./prisma-notification-repository";

const PREFIX = "int-notif";
const DAY_MS = 86_400_000;
const actor = { userId: "int-notif-actor" };

async function reset(): Promise<void> {
  await prisma.adminNotification.deleteMany();
  await prisma.variant.deleteMany({ where: { sku: { startsWith: "INT-NOTIF" } } });
  await prisma.product.deleteMany({ where: { ref: { startsWith: "INT-NOTIF" } } });
  await prisma.color.deleteMany({ where: { code: { startsWith: PREFIX } } });
  await prisma.brand.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.sizeChart.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  await prisma.role.deleteMany({ where: { code: { startsWith: "INT_NOTIF" } } });
}

async function teamMember(name: string, permissions: Record<string, string>, status: "active" | "disabled" = "active"): Promise<string> {
  const role = await prisma.role.create({ data: { code: `INT_NOTIF_${name.toUpperCase()}`, name, permissions } });
  return (await prisma.user.create({ data: { name, email: `${PREFIX}-${name}@ltdd.test`, passwordHash: "x", roleId: role.id, status } })).id;
}

async function aVariant(stock: number, lowStockThreshold: number | null = null) {
  const brand = await prisma.brand.create({ data: { name: "Int notif", slug: `${PREFIX}-brand` } });
  const chart = await prisma.sizeChart.create({ data: { slug: `${PREFIX}-chart`, name: "Int notif", sizes: ["M"] } });
  const color = await prisma.color.create({ data: { code: `${PREFIX}-noir`, name: "Noir", hex: "#0B0B0C" } });
  const product = await prisma.product.create({ data: { ref: "INT-NOTIF-001", slug: `${PREFIX}-product`, name: "Chemise notif", brandId: brand.id, sizeChartId: chart.id, basePrice: 10_000, lowStockThreshold } });
  const variant = await prisma.variant.create({ data: { productId: product.id, colorId: color.id, size: "M", sku: "INT-NOTIF-001-NOIR-M", stock } });
  return { productId: product.id, variantId: variant.id };
}

describe("admin notifications against PostgreSQL (decision of 17 Dec 2026)", () => {
  beforeEach(reset);
  afterAll(async () => {
    await reset();
    await disconnect();
  });

  it("[BO-09.9] a manual stock change under the threshold notifies the active readers of the stock module, once while unread", async () => {
    const reader = await teamMember("reader", { stock: "read" });
    const other = await teamMember("other", { orders: "manage" });
    const gone = await teamMember("gone", { stock: "manage" }, "disabled");
    const { productId, variantId } = await aVariant(6);

    await catalog.updateVariantStock.execute({ actor, productId, variantId, stock: 2, enabled: true });
    await catalog.updateVariantStock.execute({ actor, productId, variantId, stock: 6, enabled: true });
    await catalog.updateVariantStock.execute({ actor, productId, variantId, stock: 1, enabled: true });

    // Other team members of the shared test database (E2E accounts) may be notified too: only ours are checked.
    const rows = await prisma.adminNotification.findMany({ where: { userId: { in: [reader, other, gone] } } });
    expect(rows.map((row) => [row.userId, row.kind, row.subjectKey, row.href])).toEqual([[reader, "stock.lowStock", variantId, `/admin/produits/${productId}`]]);
    expect(rows[0]?.data).toEqual({ product: "Chemise notif", sku: "INT-NOTIF-001-NOIR-M", stock: 2 });
    expect(await notifications.inbox.unreadCount(reader, ["stock"])).toBe(1);
  });

  it("[BO-09.9] reaching zero notifies the sold-out, with the threshold of the product", async () => {
    const reader = await teamMember("reader", { stock: "read" });
    const { productId, variantId } = await aVariant(10, 5);

    await catalog.updateVariantStock.execute({ actor, productId, variantId, stock: 5, enabled: true });
    await catalog.updateVariantStock.execute({ actor, productId, variantId, stock: 0, enabled: true });

    expect((await notifications.inbox.latest(reader, ["stock"])).map((item) => item.kind).sort()).toEqual(["stock.lowStock", "stock.soldOut"]);
  });

  it("[BO-09.9] marks one as read for its owner only, then all, and a new drop notifies again", async () => {
    const reader = await teamMember("reader", { stock: "read" });
    const other = await teamMember("other", { stock: "read" });
    const { productId, variantId } = await aVariant(6);
    await catalog.updateVariantStock.execute({ actor, productId, variantId, stock: 1, enabled: true });
    const [mine] = await notifications.inbox.latest(reader, ["stock"]);

    expect(await notifications.inbox.markRead(other, ["stock"], mine!.id)).toBeNull();
    expect(await notifications.inbox.markRead(reader, ["stock"], mine!.id)).toBe(`/admin/produits/${productId}`);
    expect(await notifications.inbox.unreadCount(reader, ["stock"])).toBe(0);
    expect(await notifications.inbox.markAllRead(other, ["stock"])).toBe(1);

    await catalog.updateVariantStock.execute({ actor, productId, variantId, stock: 6, enabled: true });
    await catalog.updateVariantStock.execute({ actor, productId, variantId, stock: 2, enabled: true });
    expect(await notifications.inbox.unreadCount(reader, ["stock"])).toBe(1);
  });

  it("the partial unique index on the unread notifications exists in the database", async () => {
    const [index] = await prisma.$queryRaw<{ indexdef: string }[]>`SELECT indexdef FROM pg_indexes WHERE tablename = 'AdminNotification' AND indexname = 'AdminNotification_unread_key'`;
    expect(index?.indexdef).toMatch(/UNIQUE INDEX .*\("userId", kind, "subjectKey"\) WHERE \("readAt" IS NULL\)/);
  });

  it("the partial unique index drops a duplicate unread notification, also from two concurrent writers", async () => {
    const repository = new PrismaNotificationRepository(prisma);
    const one = { userId: "u1", kind: "stock.lowStock", permission: "stock", subjectKey: "v1", data: {}, href: "/admin" };

    await Promise.all([repository.addUnlessUnread([one]), repository.addUnlessUnread([one])]);

    expect(await prisma.adminNotification.count()).toBe(1);
  });

  it("the scheduled task deletes the read notifications older than the retention delay, and keeps the unread ones", async () => {
    const old = new Date(Date.now() - 40 * DAY_MS);
    await prisma.adminNotification.createMany({
      data: [
        { userId: "u1", kind: "k", permission: "stock", subjectKey: "a", href: "/admin", readAt: old },
        { userId: "u1", kind: "k", permission: "stock", subjectKey: "b", href: "/admin", readAt: new Date() },
        { userId: "u1", kind: "k", permission: "stock", subjectKey: "c", href: "/admin", createdAt: old },
      ],
    });

    expect(await scheduledTasks.purgeReadNotifications.execute()).toEqual({ deleted: 1 });
    expect((await prisma.adminNotification.findMany({ orderBy: { subjectKey: "asc" } })).map((row) => row.subjectKey)).toEqual(["b", "c"]);
  });
});
