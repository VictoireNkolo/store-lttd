import "server-only";
import { scheduledTasks } from "@/composition-root";
import { cronRoute } from "@/shared/http/cron-route";

// POST /api/cron/messages-retention, daily: contact messages are deleted after the retention period (decision D12).
export const purgeContactMessagesRoute = cronRoute("messages-retention", () => scheduledTasks.purgeContactMessages.execute());
