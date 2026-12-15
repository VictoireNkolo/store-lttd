import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { fixedClock } from "@/shared/kernel/clock";
import type { ContactMessageRetention } from "../ports/contact-message-retention";
import { PurgeOldContactMessages } from "./purge-old-messages";

class InMemoryRetention implements ContactMessageRetention {
  constructor(public receivedAt: Date[]) {}
  async deleteReceivedBefore(cutoff: Date): Promise<number> {
    const before = this.receivedAt.length;
    this.receivedAt = this.receivedAt.filter((date) => date >= cutoff);
    return before - this.receivedAt.length;
  }
}

const NOW = new Date("2026-12-15T03:00:00Z");

function setUp(receivedAt: string[]) {
  const retention = new InMemoryRetention(receivedAt.map((date) => new Date(date)));
  const auditLog = new InMemoryAuditLog();
  const task = new PurgeOldContactMessages({ retention, auditLog, clock: fixedClock(NOW), retentionMonths: 12 });
  return { retention, auditLog, task };
}

describe("PurgeOldContactMessages", () => {
  it("[D12] deletes the messages older than 12 months and keeps the others", async () => {
    const { retention, task } = setUp(["2025-12-14T10:00:00Z", "2025-12-16T10:00:00Z", "2026-12-01T10:00:00Z"]);
    expect(await task.execute()).toEqual({ purged: 1 });
    expect(retention.receivedAt).toHaveLength(2);
  });

  it("is idempotent: a second run purges nothing and writes no journal entry", async () => {
    const { auditLog, task } = setUp(["2024-01-01T00:00:00Z"]);
    await task.execute();
    expect(await task.execute()).toEqual({ purged: 0 });
    expect(auditLog.entries).toHaveLength(1);
  });

  it("records the number of purged messages in the journal, without any content", async () => {
    const { auditLog, task } = setUp(["2024-01-01T00:00:00Z", "2024-02-01T00:00:00Z"]);
    await task.execute();
    expect(auditLog.entries[0]).toMatchObject({ userId: null, action: "contactMessage.purged", module: "messages", after: { purged: 2 } });
  });
});
