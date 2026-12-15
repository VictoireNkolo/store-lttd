import "server-only";
import { revalidateTag } from "next/cache";
import { cronRoute } from "@/shared/http/cron-route";
import { CAMPAIGNS_CACHE_TAG } from "../../../ports/campaign-showcase";

// POST /api/cron/campaigns, every 5 min (docs/commun/01 §7): prices are computed on the fly, this only
// refreshes the cached pages around the start and the end of the campaigns.
export const refreshCampaignPagesRoute = cronRoute("campaigns", async () => {
  revalidateTag(CAMPAIGNS_CACHE_TAG);
  revalidateTag("products");
  return { refreshed: 1 };
});
