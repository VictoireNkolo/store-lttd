import { reported, type DashboardWatchSource, type WatchItem } from "@/shared/kernel/dashboard-watch";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

const CONSENT_WARNING_DAYS = 30;
const DAY_MS = 86_400_000;

// Image rights that end within 30 days: the ambassador must be renewed or unpublished (BO-04 §3).
export class PrismaAmbassadorWatch implements DashboardWatchSource {
  constructor(private readonly client: TransactionClient) {}

  async watch(now: Date): Promise<WatchItem[]> {
    const expiringConsents = await this.client.ambassador.count({
      where: { deletedAt: null, status: "published", consentEndDate: { gt: now, lte: new Date(now.getTime() + CONSENT_WARNING_DAYS * DAY_MS) } },
    });
    return reported([{ code: "expiringConsents", count: expiringConsents }]);
  }
}
