import { reported, type DashboardWatchSource, type WatchItem } from "@/shared/kernel/dashboard-watch";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { ContentDashboard, StorefrontGlance } from "../../ports/content-dashboard";

// What the dashboard shows of the storefront contents (BO-04 §3): the home at a glance, and the pages in draft.
export class PrismaContentDashboard implements ContentDashboard, DashboardWatchSource {
  constructor(private readonly client: TransactionClient) {}

  async glance(now: Date): Promise<StorefrontGlance> {
    // Published and inside its display dates: what a visitor sees now.
    const showing = { status: "published" as const, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] };
    const [totalSections, activeSections, publishedSlides, announcements] = await Promise.all([
      this.client.homeSection.count(),
      this.client.homeSection.count({ where: { enabled: true } }),
      this.client.heroSlide.count({ where: showing }),
      this.client.announcementMessage.count({ where: showing }),
    ]);
    return { totalSections, activeSections, publishedSlides, announcementShown: announcements > 0 };
  }

  async watch(): Promise<WatchItem[]> {
    const draftPages = await this.client.page.count({ where: { deletedAt: null, status: "draft" } });
    return reported([{ code: "draftPages", count: draftPages }]);
  }
}
