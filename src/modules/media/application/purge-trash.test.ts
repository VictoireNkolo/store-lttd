import { describe, expect, it } from "vitest";
import { fixedClock } from "@/shared/kernel/clock";
import type { TrashPurge, TrashSource } from "@/shared/kernel/trash";
import { PurgeTrash, TrashPurgeIncomplete } from "./purge-trash";

class InMemoryTrash implements TrashSource {
  constructor(
    readonly name: string,
    private trashed: { at: Date; mediaIds: string[] }[],
    private readonly failing = false,
  ) {}
  async purgeDeletedBefore(cutoff: Date): Promise<TrashPurge> {
    if (this.failing) throw new Error("database is down");
    const gone = this.trashed.filter((item) => item.at < cutoff);
    this.trashed = this.trashed.filter((item) => item.at >= cutoff);
    return { purged: gone.length, mediaIds: gone.flatMap((item) => item.mediaIds) };
  }
}

function setUp(sources: TrashSource[], mediaFails = false) {
  const candidates: string[][] = [];
  const errors: { step: string; error: unknown }[] = [];
  const task = new PurgeTrash({
    sources,
    orphanMedia: {
      execute: async ({ candidateIds }) => {
        if (mediaFails) throw new Error("storage unavailable");
        candidates.push(candidateIds);
        return { purged: candidateIds.length };
      },
    },
    clock: fixedClock(new Date("2026-12-15T03:00:00Z")),
    trashDays: async () => 30,
    onError: (step, error) => errors.push({ step, error }),
  });
  return { candidates, errors, task };
}

describe("PurgeTrash", () => {
  it("[BO-03.4] purges what was trashed more than 30 days ago and keeps the rest restorable", async () => {
    const partners = new InMemoryTrash("partners", [
      { at: new Date("2026-11-10T00:00:00Z"), mediaIds: ["logo-1"] },
      { at: new Date("2026-12-10T00:00:00Z"), mediaIds: ["logo-2"] },
    ]);
    const { task, candidates } = setUp([partners]);

    expect(await task.execute()).toEqual({ partners: 1, media: 1 });
    expect(candidates).toEqual([["logo-1"]]);
  });

  it("adds to the report what a source also cleaned in other modules (campaigns whose targets named a purged item)", async () => {
    const catalog: TrashSource = { name: "catalog", purgeDeletedBefore: async () => ({ purged: 2, mediaIds: [], cleaned: { campaignsCleaned: 3 } }) };
    const { task } = setUp([catalog, new InMemoryTrash("partners", [])]);

    expect(await task.execute()).toEqual({ catalog: 2, campaignsCleaned: 3, partners: 0, media: 0 });
  });

  it("[m-2] hands what was committed to `onReport` even when another source fails, then reports the failure", async () => {
    const catalog: TrashSource = { name: "catalog", purgeDeletedBefore: async () => ({ purged: 1, mediaIds: [], cleaned: { campaignsCleaned: 2 } }) };
    const { task } = setUp([catalog, new InMemoryTrash("partners", [], true)]);
    const reports: Record<string, number>[] = [];

    const error = await task.execute({ onReport: (report) => reports.push(report) }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(TrashPurgeIncomplete);
    expect(reports).toEqual([{ catalog: 1, campaignsCleaned: 2, partners: 0, media: 0 }]);
  });

  it("hands the report to `onReport` when everything went well", async () => {
    const { task } = setUp([new InMemoryTrash("partners", [])]);
    const reports: Record<string, number>[] = [];

    expect(await task.execute({ onReport: (report) => reports.push(report) })).toEqual({ partners: 0, media: 0 });
    expect(reports).toEqual([{ partners: 0, media: 0 }]);
  });

  it("hands to the media clean-up the media of every purged item, and reports each source", async () => {
    const { task, candidates } = setUp([
      new InMemoryTrash("catalog", [{ at: new Date("2026-01-01T00:00:00Z"), mediaIds: ["a", "b"] }]),
      new InMemoryTrash("rewards", [{ at: new Date("2026-01-01T00:00:00Z"), mediaIds: ["c"] }]),
    ]);

    expect(await task.execute()).toEqual({ catalog: 1, rewards: 1, media: 3 });
    expect(candidates[0]).toEqual(["a", "b", "c"]);
  });

  it("a failing source does not stop the next ones, and the task reports the failure", async () => {
    const rewards = new InMemoryTrash("rewards", [{ at: new Date("2026-01-01T00:00:00Z"), mediaIds: ["c"] }]);
    const { task, candidates, errors } = setUp([new InMemoryTrash("catalog", [], true), rewards]);

    const error = await task.execute().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(TrashPurgeIncomplete);
    expect((error as TrashPurgeIncomplete).failedSources).toEqual(["catalog"]);
    expect((error as Error).message).not.toContain("database is down");
    expect(candidates).toEqual([["c"]]);
    expect(errors.map((entry) => entry.step)).toEqual(["catalog"]);
    expect((errors[0]?.error as Error).message).toBe("database is down");
  });

  it("still reports the failed sources when the media clean-up fails too", async () => {
    const { task, errors } = setUp([new InMemoryTrash("catalog", [], true)], true);

    const error = await task.execute().catch((caught: unknown) => caught);

    expect((error as TrashPurgeIncomplete).failedSources).toEqual(["catalog", "media"]);
    expect(errors.map((entry) => entry.step)).toEqual(["catalog", "media"]);
  });

  it("is idempotent", async () => {
    const { task } = setUp([new InMemoryTrash("catalog", [{ at: new Date("2026-01-01T00:00:00Z"), mediaIds: [] }])]);
    await task.execute();
    expect(await task.execute()).toEqual({ catalog: 0, media: 0 });
  });
});
