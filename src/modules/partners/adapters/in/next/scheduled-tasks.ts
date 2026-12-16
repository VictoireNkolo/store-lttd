import "server-only";
import { revalidateTag } from "next/cache";
import { cronRoute } from "@/shared/http/cron-route";
import { PARTNERS_REFRESH } from "../../../ports/refresh-targets";

// POST /api/cron/partners, daily (docs/commun/01 §7): the hiding at `endsAt` is computed at each read
// (`isActiveAt`), so nothing is rewritten; the cached pages that show the partners are refreshed so that an
// expired partner leaves them within the day.
export const refreshPartnerPagesRoute = cronRoute("partners", async () => {
  for (const tag of PARTNERS_REFRESH.tags) revalidateTag(tag);
  return { refreshed: 1 };
});
