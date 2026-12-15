import "server-only";
import { revalidateTag } from "next/cache";
import { cronRoute } from "@/shared/http/cron-route";

// POST /api/cron/consents, daily (docs/commun/01 §7): the hiding at the end of a consent is computed at each read
// (`isDisplayable`), so nothing is rewritten; the cached pages that show the profiles are refreshed so that a
// profile whose consent ended disappears within the day. The alert 30 days ahead is the dashboard's.
export const refreshAmbassadorPagesRoute = cronRoute("consents", async () => {
  revalidateTag("ambassadors");
  revalidateTag("home");
  return { refreshed: 1 };
});
