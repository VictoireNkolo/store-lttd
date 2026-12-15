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
    const { retention, task } = setUp(["2026-06-14T00:00:00Z", "2026-06-16T00:00:00Z"], 6);

    expect(await task.execute()).toEqual({ purged: 1 });
    expect(retention.createdAt).toHaveLength(1);
  });

  it.each([
    [0, "2026-06-16T00:00:00Z", 0],
    [3, "2026-06-16T00:00:00Z", 0],
    [Number.NaN, "2025-12-16T00:00:00Z", 0],
    [36, "2025-12-14T00:00:00Z", 1],
  ])("[D12] keeps the stored duration %s within 6 to 12 months when it reads it", async (months, createdAt, purged) => {
    const { task } = setUp([createdAt], months);

    expect(await task.execute()).toEqual({ purged });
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
