import "server-only";
import { revalidateTag } from "next/cache";
import { scheduledTasks } from "@/composition-root";
import { cronRoute } from "@/shared/http/cron-route";

// POST /api/cron/partners, daily (docs/commun/01 §7): a partner past its end date leaves the cached pages.
export const checkPartnerExpiryRoute = cronRoute(
  "partners",
  () => scheduledTasks.checkPartnerExpiry.execute(),
  ({ ended }) => {
    if ((ended ?? 0) > 0) {
      revalidateTag("partners");
      revalidateTag("home");
    }
  },
);
