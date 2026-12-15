import type { Clock } from "@/shared/kernel/clock";
import { atLeastOne, monthsBefore } from "@/shared/kernel/retention";
import type { AuditLog } from "../ports/audit-log";
import type { AuditRetention } from "../ports/audit-retention";

type Dependencies = { retention: AuditRetention; auditLog: AuditLog; clock: Clock; retentionMonths: () => Promise<number> };

// Scheduled task (docs/commun/01 §7): entries older than the retention duration are deleted; the purge itself is
// recorded afterwards, so the journal keeps a trace of what it lost.
export class PurgeAuditLog {
  constructor(private readonly deps: Dependencies) {}

  async execute(): Promise<{ purged: number }> {
    const { retention, auditLog, clock, retentionMonths: months } = this.deps;
    const cutoff = monthsBefore(clock.now(), atLeastOne(await months()));
    const purged = await retention.deleteCreatedBefore(cutoff);
    if (purged > 0) await auditLog.record({ userId: null, action: "audit.purged", module: "audit", after: { purged, createdBefore: cutoff.toISOString() } });
    return { purged };
  }
}
