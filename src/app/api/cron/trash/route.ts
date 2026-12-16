import { revalidatePath, revalidateTag } from "next/cache";
import { scheduledTasks } from "@/composition-root";
import { CAMPAIGNS_REFRESH } from "@/modules/campaigns/ports/refresh-targets";
import { cronRoute } from "@/shared/http/cron-route";

export const dynamic = "force-dynamic";

// POST /api/cron/trash, daily (docs/commun/01 §7): items trashed for more than 30 days are deleted for good with
// their dependants, then the media that nothing references any more. The report counts items per module; the
// campaigns that lost targets to the purge (BO-05 §7) are refreshed where they show up.
export const POST = cronRoute(
  "trash",
  () => scheduledTasks.purgeTrash.execute(),
  (report) => {
    if ((report.campaignsCleaned ?? 0) === 0) return;
    for (const tag of CAMPAIGNS_REFRESH.tags) revalidateTag(tag);
    for (const path of CAMPAIGNS_REFRESH.paths) revalidatePath(path);
  },
);
