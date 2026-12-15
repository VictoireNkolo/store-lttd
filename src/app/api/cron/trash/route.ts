import { scheduledTasks } from "@/composition-root";
import { cronRoute } from "@/shared/http/cron-route";

export const dynamic = "force-dynamic";

// POST /api/cron/trash, daily (docs/commun/01 §7): items trashed for more than 30 days are deleted for good with
// their dependants, then the media that nothing references any more. The report counts items per module.
export const POST = cronRoute("trash", () => scheduledTasks.purgeTrash.execute());
