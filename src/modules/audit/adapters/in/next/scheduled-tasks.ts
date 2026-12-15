import "server-only";
import { scheduledTasks } from "@/composition-root";
import { cronRoute } from "@/shared/http/cron-route";

// POST /api/cron/audit-retention, monthly (docs/commun/01 §7): journal entries older than the retention period go.
export const purgeAuditLogRoute = cronRoute("audit-retention", () => scheduledTasks.purgeAuditLog.execute());
