import "server-only";
import { revalidateTag } from "next/cache";
import { cronRoute } from "@/shared/http/cron-route";

// POST /api/cron/partners, daily (docs/commun/01 §7): the hiding at `endsAt` is computed at each read
// (`isActiveAt`), so nothing is rewritten; the cached pages that show the partners are refreshed so that an
// expired partner leaves them within the day.
export const refreshPartnerPagesRoute = cronRoute("partners", async () => {
  revalidateTag("partners");
  revalidateTag("home");
  return { refreshed: 1 };
});
