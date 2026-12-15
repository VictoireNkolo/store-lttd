import "server-only";
import { revalidatePath } from "next/cache";
import { orders, scheduledTasks } from "@/composition-root";
import { cronRoute } from "@/shared/http/cron-route";

// POST /api/cron/orders-expiry, every 15 min (docs/commun/01 §7): submitted orders past the delay expire (BO-09.3).
export const expireOrdersRoute = cronRoute(
  "orders-expiry",
  async () => ({ expired: (await orders.expire.execute()).expired.length }),
  ({ expired }) => {
    if ((expired ?? 0) > 0) revalidatePath("/admin/commandes");
  },
);

// POST /api/cron/orders-retention, daily: orders past the retention period lose their personal data (decision D12).
export const anonymizeOrdersRoute = cronRoute("orders-retention", () => scheduledTasks.anonymizeOrders.execute());
