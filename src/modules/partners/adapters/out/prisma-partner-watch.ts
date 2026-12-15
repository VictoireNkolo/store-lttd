import { reported, type DashboardWatchSource, type WatchItem } from "@/shared/kernel/dashboard-watch";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Published partners with no logo or no link (BO-04 §3): a gap the visitors would see.
export class PrismaPartnerWatch implements DashboardWatchSource {
  constructor(private readonly client: TransactionClient) {}

  async watch(): Promise<WatchItem[]> {
    const partnersIncomplete = await this.client.partner.count({
      where: {
        deletedAt: null,
        status: "published",
        OR: [{ logoDarkId: null, logoLightId: null }, { link: null }, { link: "" }],
      },
    });
    return reported([{ code: "partnersIncomplete", count: partnersIncomplete }]);
  }
}
