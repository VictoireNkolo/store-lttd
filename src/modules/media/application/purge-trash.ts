import type { Clock } from "@/shared/kernel/clock";
import { DomainError } from "@/shared/kernel/errors";
import { daysBefore } from "@/shared/kernel/retention";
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
};

// Scheduled task (docs/commun/01 §7, daily): purges the trash of every module, then the media those items
// referenced. A source that fails does not stop the following ones; the task reports the failure at the end.
export class PurgeTrash {
  constructor(private readonly deps: Dependencies) {}

  async execute(): Promise<Record<string, number>> {
    const { sources, orphanMedia, clock } = this.deps;
    const cutoff = daysBefore(clock.now(), await this.deps.trashDays());
    const report: Record<string, number> = {};
    const candidateIds: string[] = [];
    const failed: string[] = [];

    for (const source of sources) {
      try {
        const result = await source.purgeDeletedBefore(cutoff);
        report[source.name] = result.purged;
        candidateIds.push(...result.mediaIds);
      } catch {
        report[source.name] = 0;
        failed.push(source.name);
      }
    }
    report.media = (await orphanMedia.execute({ candidateIds })).purged;

    if (failed.length > 0) throw new TrashPurgeIncomplete(failed);
    return report;
  }
}
