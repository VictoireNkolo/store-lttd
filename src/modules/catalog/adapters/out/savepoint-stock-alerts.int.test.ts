import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { SavepointStockAlerts } from "./savepoint-stock-alerts";

describe("SavepointStockAlerts against PostgreSQL", () => {
  afterAll(() => prisma.$disconnect());

  it("[BO-09.9] stock alerts failing on a database read never abort the order or the stock change", async () => {
    const committed = await prisma.$transaction(async (tx) => {
      const failingRead = async () => void (await tx.$executeRaw`SELECT * FROM "NoSuchTable"`);
      const alerts = new SavepointStockAlerts(tx, { afterChange: failingRead, afterTaken: failingRead });
      await alerts.afterTaken([{ variantId: "v1", quantity: 1 }]);
      // The transaction is still usable after the failed alert.
      return tx.$queryRaw<{ ok: number }[]>`SELECT 1 AS ok`;
    });

    expect(committed).toEqual([{ ok: 1 }]);
  });
});
