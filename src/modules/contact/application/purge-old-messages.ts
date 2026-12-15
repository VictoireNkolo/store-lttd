import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { Clock } from "@/shared/kernel/clock";
import { atLeastOne, monthsBefore } from "@/shared/kernel/retention";
import type { ContactMessageRetention } from "../ports/contact-message-retention";

type Dependencies = { retention: ContactMessageRetention; auditLog: AuditLog; clock: Clock; retentionMonths: () => Promise<number> };

// Scheduled task (docs/commun/01 §7, BO-09 §2): the messages are kept for the retention duration, then deleted.
// Running it twice in a row does nothing the second time.
export class PurgeOldContactMessages {
  constructor(private readonly deps: Dependencies) {}

  async execute(): Promise<{ purged: number }> {
    const { retention, auditLog, clock, retentionMonths: months } = this.deps;
    const cutoff = monthsBefore(clock.now(), atLeastOne(await months()));
    const purged = await retention.deleteReceivedBefore(cutoff);
    if (purged > 0) {
      await auditLog.record({ userId: null, action: "contactMessage.purged", module: "messages", after: { purged, receivedBefore: cutoff.toISOString() } });
    }
    return { purged };
  }
}
