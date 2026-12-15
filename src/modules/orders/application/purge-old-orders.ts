import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { Clock } from "@/shared/kernel/clock";
import { monthsBefore, orderRetentionMonths } from "@/shared/kernel/retention";
import type { OrderRetention } from "../ports/order-retention";

type Dependencies = { retention: OrderRetention; auditLog: AuditLog; clock: Clock; retentionMonths: () => Promise<number> };

// Scheduled task (docs/commun/01 §7, decision of 15 Dec 2026): orders older than the retention period (12 months by
// default, 6 to 12 months, Settings > Conservation) are deleted for good, with their lines and their history. The journal gets the
// count only, never an order reference or a customer datum. Idempotent.
export class PurgeOldOrders {
  constructor(private readonly deps: Dependencies) {}

  async execute(): Promise<{ purged: number }> {
    const { retention, auditLog, clock, retentionMonths: months } = this.deps;
    const cutoff = monthsBefore(clock.now(), orderRetentionMonths(await months()));
    const purged = await retention.deleteCreatedBefore(cutoff);
    if (purged > 0) await auditLog.record({ userId: null, action: "order.purged", module: "orders", after: { purged, createdBefore: cutoff.toISOString() } });
    return { purged };
  }
}
