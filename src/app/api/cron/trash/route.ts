import { revalidatePath, revalidateTag } from "next/cache";
import { scheduledTasks } from "@/composition-root";
import { CAMPAIGNS_REFRESH } from "@/modules/campaigns/ports/refresh-targets";
import { cronRoute, type TaskReport } from "@/shared/http/cron-route";

export const dynamic = "force-dynamic";

// The campaigns that lost targets to the purge (BO-05 §7) are refreshed where they show up, also when a later source
// failed: the catalog transaction has committed by then.
function refreshCleanedCampaigns(report: TaskReport): void {
  if ((report.campaignsCleaned ?? 0) === 0) return;
  for (const tag of CAMPAIGNS_REFRESH.tags) revalidateTag(tag);
  for (const path of CAMPAIGNS_REFRESH.paths) revalidatePath(path);
}

// POST /api/cron/trash, daily (docs/commun/01 §7): items trashed for more than 30 days are deleted for good with
// their dependants, then the media that nothing references any more. The report counts items per module.
export const POST = cronRoute("trash", () => scheduledTasks.purgeTrash.execute({ onReport: refreshCleanedCampaigns }));
