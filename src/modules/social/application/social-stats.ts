import type { OrderOrigins, ProductSource, ShareEvent, SocialEventRepository, VisitEvent } from "../ports/social-repositories";
import { SHARE_CHANNELS, SHARE_CONTENT_TYPES } from "./share";
import type { SocialPost, SocialStatistics, StatsRange } from "./social";

type Dependencies = { events: SocialEventRepository; orders: OrderOrigins };

const TOP_SHARED = 10;
const SOURCE_MAX = 40;
const FIELD_MAX = 60;
const CONTENT_ID_MAX = 60;

export type PostAlert = "hidden";

// Statistics of BO-08 §4 and the events that feed them (no personal data is kept).
export class SocialStatsService {
  constructor(private readonly deps: Dependencies) {}

  async recordShare(event: ShareEvent): Promise<void> {
    const known = (SHARE_CHANNELS as readonly string[]).includes(event.channel) && (SHARE_CONTENT_TYPES as readonly string[]).includes(event.contentType);
    if (!known || event.contentId === "" || event.contentId.length > CONTENT_ID_MAX) return;
    await this.deps.events.recordShare(event);
  }

  async recordVisit(event: VisitEvent): Promise<void> {
    const source = event.source.trim().toLowerCase().slice(0, SOURCE_MAX);
    if (source === "") return;
    await this.deps.events.recordVisit({ source, medium: event.medium.trim().toLowerCase().slice(0, FIELD_MAX), campaign: event.campaign.trim().toLowerCase().slice(0, FIELD_MAX) });
  }

  async overview(range: StatsRange): Promise<SocialStatistics> {
    const [visits, orders, sharesByChannel, topShared] = await Promise.all([
      this.deps.events.visitsBySource(range),
      this.deps.orders.bySource(range),
      this.deps.events.sharesByChannel(range),
      this.deps.events.topShared(range, TOP_SHARED),
    ]);
    const rows = new Map<string, { source: string; visits: number; orders: number }>();
    for (const { source, count } of visits) rows.set(source, { source, visits: count, orders: 0 });
    for (const { source, orders: total } of orders) rows.set(source, { source, visits: rows.get(source)?.visits ?? 0, orders: total });
    const byNetwork = [...rows.values()].sort((a, b) => b.visits + b.orders - (a.visits + a.orders) || a.source.localeCompare(b.source));
    return { byNetwork, sharesByChannel, topShared };
  }

  // A scheduled publication whose product is hidden raises an alert (BO-08 §3).
  async alertsFor(posts: SocialPost[], products: ProductSource): Promise<Record<string, PostAlert>> {
    const ids = [...new Set(posts.filter((post) => post.contentType === "product" && post.contentId).map((post) => post.contentId as string))];
    if (ids.length === 0) return {};
    const hidden = new Set((await products.byIds(ids)).filter((product) => !product.published).map((product) => product.id));
    const alerts: Record<string, PostAlert> = {};
    for (const post of posts) {
      const pending = Object.values(post.statusByNetwork).some((status) => status?.status === "scheduled" || status?.status === "draft");
      if (pending && post.contentId && hidden.has(post.contentId)) alerts[post.id] = "hidden";
    }
    return alerts;
  }
}
