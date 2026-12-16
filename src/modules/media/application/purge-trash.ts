import type { Clock } from "@/shared/kernel/clock";
import { DomainError } from "@/shared/kernel/errors";
import { atLeastOne, daysBefore } from "@/shared/kernel/retention";
import type { TrashSource } from "@/shared/kernel/trash";

export class TrashPurgeIncomplete extends DomainError {
  constructor(readonly failedSources: string[]) {
    super("TRASH_PURGE_INCOMPLETE", `The trash of ${failedSources.join(", ")} could not be purged.`);
  }
}

type Dependencies = {
  // Each source runs in its own transaction, with its own journal entry (wired in the composition root).
  sources: TrashSource[];
  orphanMedia: { execute(input: { candidateIds: string[] }): Promise<{ purged: number }> };
  clock: Clock;
  // Read at each run (settings, group retention).
  trashDays: () => Promise<number>;
  // The original error goes to the technical log (no personal data in it); the task itself reports the source names.
  onError: (step: string, error: unknown) => void;
};

// Scheduled task (docs/commun/01 §7, daily): purges the trash of every module, then the media those items
// referenced. A source that fails does not stop the following ones; the task reports the failure at the end.
export class PurgeTrash {
  constructor(private readonly deps: Dependencies) {}

  // `onReport` receives what was committed, failure or not: the caller refreshes the pages a committed source changed
  // (campaigns cleaned by the catalog purge) even when a later source fails.
  async execute(options: { onReport?: (report: Record<string, number>) => void } = {}): Promise<Record<string, number>> {
    const { sources, orphanMedia, clock } = this.deps;
    const cutoff = daysBefore(clock.now(), atLeastOne(await this.deps.trashDays()));
    const report: Record<string, number> = {};
    const candidateIds: string[] = [];
    const failed: string[] = [];

    for (const source of sources) {
      try {
        const result = await source.purgeDeletedBefore(cutoff);
        report[source.name] = result.purged;
        for (const [key, count] of Object.entries(result.cleaned ?? {})) report[key] = (report[key] ?? 0) + count;
        candidateIds.push(...result.mediaIds);
      } catch (error) {
        this.deps.onError(source.name, error);
        report[source.name] = 0;
        failed.push(source.name);
      }
    }
    try {
      report.media = (await orphanMedia.execute({ candidateIds })).purged;
    } catch (error) {
      // The sources that failed are still reported, whatever happens to the media clean-up.
      this.deps.onError("media", error);
      report.media = 0;
      failed.push("media");
    }

    options.onReport?.(report);
    if (failed.length > 0) throw new TrashPurgeIncomplete(failed);
    return report;
  }
}
