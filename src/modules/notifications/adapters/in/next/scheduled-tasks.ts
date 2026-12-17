import "server-only";
import { scheduledTasks } from "@/composition-root";
import { cronRoute } from "@/shared/http/cron-route";

// POST /api/cron/notifications-retention, daily: read admin notifications are deleted after the delay of
// Paramètres > Conservation (30 days by default); unread ones are kept.
export const purgeReadNotificationsRoute = cronRoute("notifications-retention", () => scheduledTasks.purgeReadNotifications.execute());
