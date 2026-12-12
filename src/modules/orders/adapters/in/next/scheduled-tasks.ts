import "server-only";
import { revalidatePath } from "next/cache";
import { orders } from "@/composition-root";
import { isAuthorizedCron } from "@/shared/http/cron-auth";
import { logger } from "@/shared/logging/logger";

// POST /api/cron/orders-expiry, every 15 min (docs/commun/01 §7): submitted orders past the delay expire (BO-09.3).
export async function expireOrdersRoute(request: Request): Promise<Response> {
  if (!isAuthorizedCron(request)) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    const { expired } = await orders.expire.execute();
    if (expired.length > 0) revalidatePath("/admin/commandes");
    return Response.json({ expired: expired.length });
  } catch (error) {
    logger.error({ err: error }, "order expiry task failed");
    return Response.json({ error: "unexpected" }, { status: 500 });
  }
}
