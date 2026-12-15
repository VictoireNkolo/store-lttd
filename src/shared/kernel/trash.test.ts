import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { fixedClock } from "./clock";
import { PurgeTrash, type TrashSource } from "./trash";

class InMemoryTrash implements TrashSource {
  constructor(
    readonly name: string,
    public trashedAt: Date[],
  ) {}
  async purgeDeletedBefore(cutoff: Date): Promise<number> {
    const before = this.trashedAt.length;
    this.trashedAt = this.trashedAt.filter((date) => date >= cutoff);
    return before - this.trashedAt.length;
  }
}

function setUp(sources: InMemoryTrash[], orphans = 0) {
  const calls: string[] = [];
  const auditLog = new InMemoryAuditLog();
  const task = new PurgeTrash({
    sources,
    orphanMedia: { execute: async () => (calls.push("media"), { purged: orphans }) },
    auditLog,
    clock: fixedClock(new Date("2026-12-15T03:00:00Z")),
    trashDays: 30,
  });
  return { auditLog, calls, task };
}

describe("PurgeTrash", () => {
  it("[BO-03.4] purges what was trashed more than 30 days ago and keeps the rest restorable", async () => {
    const partners = new InMemoryTrash("partners", [new Date("2026-11-10T00:00:00Z"), new Date("2026-12-10T00:00:00Z")]);
    const { task } = setUp([partners]);

    expect(await task.execute()).toEqual({ partners: 1, media: 0 });
    expect(partners.trashedAt).toEqual([new Date("2026-12-10T00:00:00Z")]);
  });

  it("purges the orphan media after the items, and reports every source", async () => {
    const { task, calls } = setUp([new InMemoryTrash("catalog", [new Date("2026-01-01T00:00:00Z")]), new InMemoryTrash("rewards", [])], 4);

    expect(await task.execute()).toEqual({ catalog: 1, rewards: 0, media: 4 });
    expect(calls).toEqual(["media"]);
  });

  it("is idempotent and journalises only a run that purged something", async () => {
    const { task, auditLog } = setUp([new InMemoryTrash("catalog", [new Date("2026-01-01T00:00:00Z")])]);
    await task.execute();
    await task.execute();

    expect(auditLog.actions()).toEqual(["trash.purged"]);
    expect(auditLog.entries[0]?.after).toMatchObject({ catalog: 1, media: 0 });
  });
});
