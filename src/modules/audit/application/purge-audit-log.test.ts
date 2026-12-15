import { describe, expect, it } from "vitest";
import { fixedClock } from "@/shared/kernel/clock";
import { InMemoryAuditLog } from "../testing/in-memory-audit-log";
import type { AuditRetention } from "../ports/audit-retention";
import { PurgeAuditLog } from "./purge-audit-log";

class InMemoryRetention implements AuditRetention {
  constructor(public createdAt: Date[]) {}
  async deleteCreatedBefore(cutoff: Date): Promise<number> {
    const before = this.createdAt.length;
    this.createdAt = this.createdAt.filter((date) => date >= cutoff);
    return before - this.createdAt.length;
  }
}

function setUp(createdAt: string[]) {
  const retention = new InMemoryRetention(createdAt.map((date) => new Date(date)));
  const auditLog = new InMemoryAuditLog();
  const task = new PurgeAuditLog({ retention, auditLog, clock: fixedClock(new Date("2026-12-15T03:00:00Z")), retentionMonths: 12 });
  return { retention, auditLog, task };
}

describe("PurgeAuditLog", () => {
  it("[BO-10.5] purges the entries older than 12 months and keeps the recent ones", async () => {
    const { retention, task } = setUp(["2025-12-01T00:00:00Z", "2026-01-01T00:00:00Z", "2026-12-01T00:00:00Z"]);
    expect(await task.execute()).toEqual({ purged: 1 });
    expect(retention.createdAt).toHaveLength(2);
  });

  it("records its own purge once, and nothing when there was nothing to purge", async () => {
    const { auditLog, task } = setUp(["2020-01-01T00:00:00Z"]);
    await task.execute();
    await task.execute();
    expect(auditLog.actions()).toEqual(["audit.purged"]);
  });
});
