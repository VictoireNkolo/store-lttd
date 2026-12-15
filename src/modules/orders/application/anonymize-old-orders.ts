import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { Clock } from "@/shared/kernel/clock";
import { monthsBefore } from "@/shared/kernel/retention";
import type { OrderRetention } from "../ports/order-retention";

type Dependencies = { retention: OrderRetention; auditLog: AuditLog; clock: Clock; retentionMonths: () => Promise<number> };

// Scheduled task (docs/commun/01 §7, commun/05 §5): at the end of the retention period an order loses the data that
// identify the customer (name, phone, e-mail, address, notes, WhatsApp message, UTM). Idempotent: an order already
// anonymized is not touched again.
export class AnonymizeOldOrders {
  constructor(private readonly deps: Dependencies) {}

  async execute(): Promise<{ anonymized: number }> {
    const { retention, auditLog, clock, retentionMonths: months } = this.deps;
    const now = clock.now();
    const cutoff = monthsBefore(now, await months());
    const anonymized = await retention.anonymizeCreatedBefore(cutoff, now);
    if (anonymized > 0) await auditLog.record({ userId: null, action: "order.anonymized", module: "orders", after: { anonymized, createdBefore: cutoff.toISOString() } });
    return { anonymized };
  }
}
