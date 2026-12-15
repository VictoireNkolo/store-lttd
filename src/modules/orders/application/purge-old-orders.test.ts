import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { fixedClock } from "@/shared/kernel/clock";
import { InMemoryOrderRetention } from "../testing/in-memory-order-retention";
import { PurgeOldOrders } from "./purge-old-orders";

const NOW = new Date("2026-12-15T03:00:00Z");

function setUp(createdAt: string[], months = 12) {
  const retention = new InMemoryOrderRetention(createdAt.map((date) => new Date(date)));
  const auditLog = new InMemoryAuditLog();
  const task = new PurgeOldOrders({ retention, auditLog, clock: fixedClock(NOW), retentionMonths: async () => months });
  return { retention, auditLog, task };
}

describe("PurgeOldOrders", () => {
  it("[D12] deletes the orders older than 12 months and keeps the recent ones", async () => {
    const { retention, task } = setUp(["2025-12-14T10:00:00Z", "2025-12-16T10:00:00Z", "2026-11-01T00:00:00Z"]);

    expect(await task.execute()).toEqual({ purged: 1 });
    expect(retention.createdAt).toHaveLength(2);
  });

  it("reads the duration from the settings at each run", async () => {
    const { retention, task } = setUp(["2024-12-01T00:00:00Z", "2025-12-16T10:00:00Z"], 36);

    expect(await task.execute()).toEqual({ purged: 0 });
    expect(retention.createdAt).toHaveLength(2);
  });

  it("is idempotent and journalises each purge once", async () => {
    const { auditLog, task } = setUp(["2020-01-01T00:00:00Z"]);
    await task.execute();

    expect(await task.execute()).toEqual({ purged: 0 });
    expect(auditLog.actions()).toEqual(["order.purged"]);
  });

  it("journalises the count only, never an order reference or a customer datum", async () => {
    const { auditLog, task } = setUp(["2020-01-01T00:00:00Z"]);
    await task.execute();

    expect(Object.keys(auditLog.entries[0]?.after ?? {}).sort()).toEqual(["createdBefore", "purged"]);
  });
});
