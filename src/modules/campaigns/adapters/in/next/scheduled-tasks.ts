import "server-only";
import { revalidateTag } from "next/cache";
import { isAuthorizedCron } from "@/shared/http/cron-auth";
import { CAMPAIGNS_CACHE_TAG } from "../../../ports/campaign-showcase";

// POST /api/cron/campaigns, every 5 min (docs/commun/01 §7): prices are computed on the fly, this only
// refreshes the cached pages around the start and the end of the campaigns.
export async function refreshCampaignPagesRoute(request: Request): Promise<Response> {
  if (!isAuthorizedCron(request)) return Response.json({ error: "unauthorized" }, { status: 401 });
  revalidateTag(CAMPAIGNS_CACHE_TAG);
  revalidateTag("products");
  return Response.json({ refreshed: true });
}
