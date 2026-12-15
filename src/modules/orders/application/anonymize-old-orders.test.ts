import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { fixedClock } from "@/shared/kernel/clock";
import type { OrderRetention } from "../ports/order-retention";
import { AnonymizeOldOrders } from "./anonymize-old-orders";

type StoredOrder = { createdAt: Date; anonymizedAt: Date | null };

class InMemoryOrderRetention implements OrderRetention {
  constructor(public orders: StoredOrder[]) {}
  async anonymizeCreatedBefore(cutoff: Date, at: Date): Promise<number> {
    const concerned = this.orders.filter((order) => order.createdAt < cutoff && order.anonymizedAt === null);
    for (const order of concerned) order.anonymizedAt = at;
    return concerned.length;
  }
}

const NOW = new Date("2026-12-15T03:00:00Z");

function setUp(createdAt: string[]) {
  const retention = new InMemoryOrderRetention(createdAt.map((date) => ({ createdAt: new Date(date), anonymizedAt: null })));
  const auditLog = new InMemoryAuditLog();
  const task = new AnonymizeOldOrders({ retention, auditLog, clock: fixedClock(NOW), retentionMonths: 36 });
  return { retention, auditLog, task };
}

describe("AnonymizeOldOrders", () => {
  it("[D12] anonymizes the orders older than 3 years and leaves the recent ones", async () => {
    const { retention, task } = setUp(["2023-12-14T10:00:00Z", "2023-12-16T10:00:00Z", "2026-01-01T00:00:00Z"]);
    expect(await task.execute()).toEqual({ anonymized: 1 });
    expect(retention.orders.map((order) => order.anonymizedAt !== null)).toEqual([true, false, false]);
  });

  it("is idempotent: an order is anonymized once and journalised once", async () => {
    const { auditLog, task } = setUp(["2020-01-01T00:00:00Z"]);
    await task.execute();
    expect(await task.execute()).toEqual({ anonymized: 0 });
    expect(auditLog.actions()).toEqual(["order.anonymized"]);
  });

  it("journalises the count only, never an order reference or a customer datum", async () => {
    const { auditLog, task } = setUp(["2020-01-01T00:00:00Z"]);
    await task.execute();
    expect(Object.keys(auditLog.entries[0]?.after ?? {}).sort()).toEqual(["anonymized", "createdBefore"]);
  });
});
