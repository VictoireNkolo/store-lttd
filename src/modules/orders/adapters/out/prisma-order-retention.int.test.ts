import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { ANONYMIZED_CUSTOMER_NAME } from "../../ports/order-retention";
import { PrismaOrderRetention } from "./prisma-order-retention";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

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
    internalNote: "Client fidèle",
    whatsAppMessage: "Bonjour, commande",
    utmSource: { utm_source: "facebook" },
    createdAt,
  };
}

describe("PrismaOrderRetention against PostgreSQL", () => {
  const retention = new PrismaOrderRetention(prisma);
  const clean = async () => {
    await prisma.orderStatusHistory.deleteMany();
    await prisma.orderLine.deleteMany();
    await prisma.order.deleteMany();
  };
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await prisma.$disconnect();
  });

  it("[D12] anonymizes the orders created before the cutoff, keeps their amounts, lines and statuses, and does it once", async () => {
    const old = await prisma.order.create({
      data: {
        ...anOrder("LTDD-200101-0001", daysAgo(3 * 365 + 40)),
        lines: { create: { position: 1, variantId: "v1", productId: "p1", productRef: "T-01", productName: "T-shirt", brandName: "LTDD", color: "Noir", size: "M", quantity: 1, unitPrice: 20_000, basePrice: 20_000 } },
        history: { create: { status: "submitted", note: "Client : Arnaud" } },
      },
    });
    const recent = await prisma.order.create({ data: anOrder("LTDD-261201-0001", daysAgo(10)) });
    const cutoff = daysAgo(3 * 365);

    expect(await retention.anonymizeCreatedBefore(cutoff, new Date())).toBe(1);
    expect(await retention.anonymizeCreatedBefore(cutoff, new Date())).toBe(0);

    const stored = await prisma.order.findUniqueOrThrow({ where: { id: old.id }, include: { lines: true, history: true } });
    expect(stored).toMatchObject({
      customerName: ANONYMIZED_CUSTOMER_NAME,
      customerPhone: "",
      customerEmail: null,
      address: "",
      customerNote: "",
      internalNote: "",
      whatsAppMessage: "",
      total: 20_000,
      reference: "LTDD-200101-0001",
      status: "submitted",
    });
    expect(stored.utmSource).toBeNull();
    expect(stored.anonymizedAt).not.toBeNull();
    expect(stored.lines).toHaveLength(1);
    expect(stored.history[0]?.note).toBeNull();
    expect(await prisma.order.findUniqueOrThrow({ where: { id: recent.id } })).toMatchObject({ customerName: "Arnaud Mbarga", anonymizedAt: null });
  });
});
