import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { Clock } from "./clock";
import { daysBefore } from "./retention";

// One module's share of the trash (BO-03.4: logical deletion with `deletedAt`, then a purge after 30 days).
export interface TrashSource {
  readonly name: string;
  // Deletes for good, with their dependants, the items trashed before the cutoff; returns how many.
  // An item that something still depends on is kept and retried at the next run.
  purgeDeletedBefore(cutoff: Date): Promise<number>;
}

export interface OrphanMediaPurger {
  execute(): Promise<{ purged: number }>;
}

type Dependencies = { sources: TrashSource[]; orphanMedia: OrphanMediaPurger; auditLog: AuditLog; clock: Clock; trashDays: number };

// Scheduled task (docs/commun/01 §7, daily): purges the trash of every module, then the media that nothing uses any
// more (the files of the purged items). Wired in the composition root: no module imports another.
export class PurgeTrash {
  constructor(private readonly deps: Dependencies) {}

  async execute(): Promise<Record<string, number>> {
    const { sources, orphanMedia, auditLog, clock, trashDays } = this.deps;
    const cutoff = daysBefore(clock.now(), trashDays);
    const report: Record<string, number> = {};
    for (const source of sources) report[source.name] = await source.purgeDeletedBefore(cutoff);
    report.media = (await orphanMedia.execute()).purged;

    if (Object.values(report).some((count) => count > 0)) {
      await auditLog.record({ userId: null, action: "trash.purged", module: "audit", after: { ...report, trashedBefore: cutoff.toISOString() } });
    }
    return report;
  }
}
