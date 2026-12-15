import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaOrderRetention } from "./prisma-order-retention";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

function anOrder(reference: string, createdAt: Date) {
  return {
    reference,
    customerName: "Arnaud Mbarga",
    customerPhone: "237677123456",
    fulfillment: "delivery" as const,
    subtotal: 20_000,
    discount: 0,
    total: 20_000,
    whatsAppMessage: "Bonjour, commande",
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

  it("[D12] deletes the orders created before the cutoff with their lines and history, keeps the others, and does it once", async () => {
    await prisma.order.create({
      data: {
        ...anOrder("LTDD-200101-0001", daysAgo(400)),
        lines: { create: { position: 1, variantId: "v1", productId: "p1", productRef: "T-01", productName: "T-shirt", brandName: "LTDD", color: "Noir", size: "M", quantity: 1, unitPrice: 20_000, basePrice: 20_000 } },
        history: { create: { status: "submitted", note: "Client : Arnaud" } },
      },
    });
    await prisma.order.create({ data: anOrder("LTDD-261201-0001", daysAgo(10)) });
    const cutoff = daysAgo(365);

    expect(await retention.deleteCreatedBefore(cutoff)).toBe(1);
    expect(await retention.deleteCreatedBefore(cutoff)).toBe(0);

    expect((await prisma.order.findMany()).map((order) => order.reference)).toEqual(["LTDD-261201-0001"]);
    expect(await prisma.orderLine.count()).toBe(0);
    expect(await prisma.orderStatusHistory.count()).toBe(0);
  });
});
