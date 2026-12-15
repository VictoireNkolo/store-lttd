import { reported, type DashboardWatchSource, type WatchItem } from "@/shared/kernel/dashboard-watch";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Products to look at: drafts, and publications scheduled in the future (BO-04 §3).
export class PrismaCatalogWatch implements DashboardWatchSource {
  constructor(private readonly client: TransactionClient) {}

  async watch(now: Date): Promise<WatchItem[]> {
    const [draftProducts, scheduledProducts] = await Promise.all([
      this.client.product.count({ where: { deletedAt: null, status: "draft" } }),
      this.client.product.count({ where: { deletedAt: null, status: "published", publishAt: { gt: now } } }),
    ]);
    return reported([
      { code: "draftProducts", count: draftProducts },
      { code: "scheduledProducts", count: scheduledProducts },
    ]);
  }
}
