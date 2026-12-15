import "server-only";
import { scheduledTasks } from "@/composition-root";
import { cronRoute } from "@/shared/http/cron-route";

// POST /api/cron/sessions, hourly (docs/commun/01 §7): expired sessions and spent reset links are deleted.
export const purgeExpiredCredentialsRoute = cronRoute("sessions", () => scheduledTasks.purgeExpiredCredentials.execute());
