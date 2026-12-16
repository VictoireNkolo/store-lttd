import { reported, type DashboardWatchSource, type WatchItem } from "@/shared/kernel/dashboard-watch";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { pendingPostAlert } from "../../application/social-stats";
import type { NetworkStatus, SocialPost } from "../../application/social";
import type { ProductSource } from "../../ports/social-repositories";

type NetworkStatuses = Record<string, { status?: string } | undefined>;

// Publications to look at: scheduled ones, the ones that failed on a network, and the ones still to publish whose product
// is sold out (BO-04 §3, BO-08 §3).
export class PrismaSocialWatch implements DashboardWatchSource {
  constructor(
    private readonly client: TransactionClient,
    private readonly products: ProductSource,
  ) {}

  async watch(now: Date): Promise<WatchItem[]> {
    const posts = await this.client.socialPost.findMany({ select: { scheduledAt: true, statusByNetwork: true, contentType: true, contentId: true } });
    const statusesOf = (post: { statusByNetwork: unknown }) => Object.values((post.statusByNetwork ?? {}) as NetworkStatuses).map((entry) => entry?.status);
    return reported([
      { code: "scheduledPosts", count: posts.filter((post) => post.scheduledAt !== null && post.scheduledAt > now && statusesOf(post).includes("scheduled")).length },
      { code: "failedPosts", count: posts.filter((post) => statusesOf(post).includes("failed")).length },
      { code: "soldOutPosts", count: await this.countSoldOut(posts) },
    ]);
  }

  private async countSoldOut(posts: { statusByNetwork: unknown; contentType: string | null; contentId: string | null }[]): Promise<number> {
    const productPosts = posts.filter((post) => post.contentType === "product" && post.contentId);
    if (productPosts.length === 0) return 0;
    const byId = new Map((await this.products.byIds([...new Set(productPosts.map((post) => post.contentId as string))])).map((product) => [product.id, product]));
    return productPosts.filter((post) => pendingPostAlert({ statusByNetwork: post.statusByNetwork as Partial<Record<string, NetworkStatus>> as SocialPost["statusByNetwork"] }, byId.get(post.contentId as string)) === "soldOut").length;
  }
}
