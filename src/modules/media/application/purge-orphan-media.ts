import type { Clock } from "@/shared/kernel/clock";
import { daysBefore } from "@/shared/kernel/retention";
import type { MediaRepository, MediaTransaction } from "../ports/media-repository";
import type { MediaUsageSource } from "../ports/media-usage-source";
import type { Storage } from "../ports/storage";
import { storageKeysOf } from "./media-files";
import { collectUsages } from "./media-admin";

type Dependencies = {
  repository: MediaRepository;
  transaction: MediaTransaction;
  storage: Storage;
  usageSources: MediaUsageSource[];
  clock: Clock;
  // A media younger than this is left alone: it may be uploaded and not attached yet.
  graceDays: number;
};

const BATCH_SIZE = 200;
const MAX_PURGED_PER_RUN = 500;

// Scheduled task (docs/commun/01 §7, "avec leurs médias orphelins"): a media that no content references, through any
// usage source, and that is older than the grace period is deleted with its files. It uses the same usage check as
// the manual deletion of the library, so a used media is never removed. Trashed contents still reference their
// media (they can be restored), so their media go only after the contents are purged for good.
export class PurgeOrphanMedia {
  constructor(private readonly deps: Dependencies) {}

  async execute(): Promise<{ purged: number }> {
    const { repository, transaction, storage, usageSources, clock, graceDays } = this.deps;
    const cutoff = daysBefore(clock.now(), graceDays);
    let purged = 0;
    let after: string | null = null;

    while (purged < MAX_PURGED_PER_RUN) {
      const batch: string[] = await repository.listIdsCreatedBefore(cutoff, after, BATCH_SIZE);
      if (batch.length === 0) break;
      after = batch[batch.length - 1] ?? null;

      const used = new Set((await collectUsages(usageSources, batch)).map((usage) => usage.mediaId));
      for (const id of batch.filter((candidate) => !used.has(candidate))) {
        if (purged >= MAX_PURGED_PER_RUN) break;
        const removed = await transaction.run(async ({ media: mediaRepository, auditLog }) => {
          const found = await mediaRepository.findById(id);
          if (!found) return null;
          await mediaRepository.delete(id);
          await auditLog.record({ userId: null, action: "media.orphanPurged", module: "media", entityType: "Media", entityId: id, before: { name: found.originalName, folder: found.folder } });
          return found;
        });
        if (!removed) continue;
        // Files go after the commit: a failure here leaves unreferenced files, never a record without its files.
        await storage.remove(storageKeysOf(removed));
        purged += 1;
      }
      if (batch.length < BATCH_SIZE) break;
    }
    return { purged };
  }
}
