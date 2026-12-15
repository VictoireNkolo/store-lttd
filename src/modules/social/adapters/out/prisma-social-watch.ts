import { reported, type DashboardWatchSource, type WatchItem } from "@/shared/kernel/dashboard-watch";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

type NetworkStatuses = Record<string, { status?: string } | undefined>;

// Publications to look at: scheduled ones and the ones that failed on a network (BO-04 §3).
export class PrismaSocialWatch implements DashboardWatchSource {
  constructor(private readonly client: TransactionClient) {}

  async watch(now: Date): Promise<WatchItem[]> {
    const posts = await this.client.socialPost.findMany({ select: { scheduledAt: true, statusByNetwork: true } });
    const statusesOf = (post: { statusByNetwork: unknown }) => Object.values((post.statusByNetwork ?? {}) as NetworkStatuses).map((entry) => entry?.status);
    return reported([
      { code: "scheduledPosts", count: posts.filter((post) => post.scheduledAt !== null && post.scheduledAt > now && statusesOf(post).includes("scheduled")).length },
      { code: "failedPosts", count: posts.filter((post) => statusesOf(post).includes("failed")).length },
    ]);
  }
}
