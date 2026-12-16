import type { Clock } from "@/shared/kernel/clock";
import { atLeastOne, daysBefore } from "@/shared/kernel/retention";
import type { MediaLifecycle } from "../ports/media-lifecycle";
import type { MediaTransaction } from "../ports/media-repository";
import type { MediaUsageSource } from "../ports/media-usage-source";
import type { Storage } from "../ports/storage";
import { collectUsages } from "./media-admin";
import { storageKeysOf } from "./media-files";

type Dependencies = {
  transaction: MediaTransaction;
  lifecycle: MediaLifecycle;
  storage: Storage;
  usageSources: MediaUsageSource[];
  clock: Clock;
  // Days a detached media waits before it is deleted, read at each run (settings, group retention).
  orphanMediaDays: () => Promise<number>;
};

const BATCH_SIZE = 200;
const MAX_PURGED_PER_RUN = 500;

// Scheduled task (docs/commun/01 §7, "avec leurs médias orphelins"). Two sources of deletion, both through the
// same usage check as the manual deletion of the library, repeated inside the transaction of the deletion:
//  1. the media of the items that the trash purge has just deleted, if nothing else uses them;
//  2. the media that were used and no longer are, once they have been unused for the grace period.
// A media that was never attached is never purged: uploading ahead of time is a normal use of the library.
export class PurgeOrphanMedia {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { candidateIds: string[] }): Promise<{ purged: number }> {
    const run = { removed: 0 };
    const { lifecycle, usageSources, clock } = this.deps;
    const now = clock.now();
    const cutoff = daysBefore(now, atLeastOne(await this.deps.orphanMediaDays()));

    for (const batch of chunks([...new Set(input.candidateIds)], BATCH_SIZE)) {
      const used = await usedAmong(usageSources, batch);
      for (const id of batch.filter((candidate) => !used.has(candidate))) await this.removeIfUnused(id, run);
    }

    let after: string | null = null;
    while (run.removed < MAX_PURGED_PER_RUN) {
      const states = await lifecycle.page(after, BATCH_SIZE);
      if (states.length === 0) break;
      after = states[states.length - 1]?.id ?? null;

      const used = await usedAmong(usageSources, states.map((state) => state.id));
      const nowUsed = states.filter((state) => used.has(state.id) && (!state.seenUsed || state.orphanedSince !== null));
      if (nowUsed.length > 0) await lifecycle.markUsed(nowUsed.map((state) => state.id), now);

      const unused = states.filter((state) => !used.has(state.id) && state.seenUsed);
      const toMark = unused.filter((state) => state.orphanedSince === null).map((state) => state.id);
      if (toMark.length > 0) await lifecycle.markOrphaned(toMark, now);
      for (const state of unused) {
        if (state.orphanedSince !== null && state.orphanedSince < cutoff) await this.removeIfUnused(state.id, run);
      }
      if (states.length < BATCH_SIZE) break;
    }
    return { purged: run.removed };
  }

  private async removeIfUnused(id: string, run: { removed: number }): Promise<void> {
    if (run.removed >= MAX_PURGED_PER_RUN) return;
    const { transaction, storage, usageSources } = this.deps;
    const removed = await transaction.run(async ({ media: repository, auditLog }) => {
      const found = await repository.findForDeletion(id);
      if (!found) return null;
      // Checked again in the transaction, like DeleteMedia, with the row locked: a media attached since the first check
      // stays, and an attachment in progress is waited for (the attach check takes the same lock).
      if ((await collectUsages(usageSources, [id])).length > 0) return null;
      await repository.delete(id);
      await auditLog.record({ userId: null, action: "media.orphanPurged", module: "media", entityType: "Media", entityId: id, before: { name: found.originalName, folder: found.folder } });
      return found;
    });
    if (!removed) return;
    // Files go after the commit: a failure here leaves unreferenced files, never a record without its files.
    await storage.remove(storageKeysOf(removed));
    run.removed += 1;
  }
}

async function usedAmong(sources: MediaUsageSource[], ids: string[]): Promise<Set<string>> {
  return new Set((await collectUsages(sources, ids)).map((usage) => usage.mediaId));
}

function chunks<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) result.push(items.slice(index, index + size));
  return result;
}
