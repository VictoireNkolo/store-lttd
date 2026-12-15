import "server-only";
import { revalidateTag } from "next/cache";
import { scheduledTasks } from "@/composition-root";
import { cronRoute } from "@/shared/http/cron-route";

// POST /api/cron/consents, daily (docs/commun/01 §7): the profiles whose consent just ended disappear from the
// cached pages; the consents ending within 30 days are counted (the dashboard lists them).
export const checkConsentExpiryRoute = cronRoute(
  "consents",
  () => scheduledTasks.checkConsentExpiry.execute(),
  ({ ended }) => {
    if ((ended ?? 0) > 0) {
      revalidateTag("ambassadors");
      revalidateTag("home");
    }
  },
);
