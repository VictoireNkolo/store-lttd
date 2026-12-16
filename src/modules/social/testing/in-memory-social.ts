import { DEFAULT_SHARE_SETTINGS, type ShareSettings } from "../application/share";
import { SOCIAL_NETWORKS, type AccountInput, type NetworkStatus, type PostInput, type SocialAccount, type SocialNetwork, type SocialPost, type StatsRange } from "../application/social";
import type { OrderOrigins, ProductSource, ShareEvent, ShareSettingsRepository, SocialAccountRepository, SocialEventRepository, SocialPostRepository, VisitEvent } from "../ports/social-repositories";

export class InMemorySocialAccounts implements SocialAccountRepository {
  rows: SocialAccount[] = SOCIAL_NETWORKS.map((network, position) => ({ id: `acc-${network}`, network, name: "", url: "", showOnSite: true, position }));

  async all(): Promise<SocialAccount[]> {
    return [...this.rows].sort((a, b) => a.position - b.position);
  }

  async find(id: string): Promise<SocialAccount | null> {
    const row = this.rows.find((candidate) => candidate.id === id);
    return row ? { ...row } : null;
  }

  async update(id: string, input: AccountInput): Promise<SocialAccount> {
    const row = this.rows.find((candidate) => candidate.id === id) as SocialAccount;
    Object.assign(row, input);
    return { ...row };
  }

  async reorder(orderedIds: string[]): Promise<void> {
    orderedIds.forEach((id, position) => {
      const row = this.rows.find((candidate) => candidate.id === id);
      if (row) row.position = position;
    });
  }
}

export class InMemoryShareSettings implements ShareSettingsRepository {
  settings: ShareSettings = structuredClone(DEFAULT_SHARE_SETTINGS);

  async get(): Promise<ShareSettings> {
    return structuredClone(this.settings);
  }

  async save(settings: ShareSettings): Promise<void> {
    this.settings = structuredClone(settings);
  }
}

export class InMemorySocialPosts implements SocialPostRepository {
  rows: SocialPost[] = [];
  private counter = 0;

  async list(): Promise<SocialPost[]> {
    return [...this.rows].reverse();
  }

  async find(id: string): Promise<SocialPost | null> {
    const row = this.rows.find((candidate) => candidate.id === id);
    return row ? structuredClone(row) : null;
  }

  async save(id: string | null, input: PostInput, statusByNetwork: Partial<Record<SocialNetwork, NetworkStatus>>, authorId: string): Promise<SocialPost> {
    const existing = id ? this.rows.find((row) => row.id === id) : undefined;
    if (existing) {
      Object.assign(existing, input, { statusByNetwork });
      return { ...existing };
    }
    const created: SocialPost = { ...input, id: `post-${++this.counter}`, statusByNetwork, authorId, createdAt: new Date("2026-12-14T10:00:00Z") };
    this.rows.push(created);
    return { ...created };
  }

  async setStatuses(id: string, statusByNetwork: Partial<Record<SocialNetwork, NetworkStatus>>): Promise<void> {
    const row = this.rows.find((candidate) => candidate.id === id);
    if (row) row.statusByNetwork = statusByNetwork;
  }

  async remove(id: string): Promise<void> {
    this.rows = this.rows.filter((row) => row.id !== id);
  }
}

export class InMemorySocialEvents implements SocialEventRepository {
  shares: (ShareEvent & { at: Date })[] = [];
  visits: (VisitEvent & { at: Date })[] = [];

  constructor(private readonly now: () => Date = () => new Date("2026-12-14T10:00:00Z")) {}

  async recordShare(event: ShareEvent): Promise<void> {
    this.shares.push({ ...event, at: this.now() });
  }

  async recordVisit(event: VisitEvent): Promise<void> {
    this.visits.push({ ...event, at: this.now() });
  }

  async visitsBySource(range: StatsRange): Promise<{ source: string; count: number }[]> {
    return count(this.visits.filter((visit) => within(visit.at, range)).map((visit) => visit.source)).map(([source, total]) => ({ source, count: total }));
  }

  async sharesByChannel(range: StatsRange): Promise<{ channel: string; count: number }[]> {
    return count(this.shares.filter((share) => within(share.at, range)).map((share) => share.channel)).map(([channel, total]) => ({ channel, count: total }));
  }

  async topShared(range: StatsRange, limit: number): Promise<{ contentType: string; contentId: string; count: number }[]> {
    const keys = this.shares.filter((share) => within(share.at, range)).map((share) => `${share.contentType}|${share.contentId}`);
    return count(keys)
      .slice(0, limit)
      .map(([key, total]) => {
        const [contentType, contentId] = key.split("|") as [string, string];
        return { contentType, contentId, count: total };
      });
  }
}

function within(date: Date, range: StatsRange): boolean {
  return date >= range.from && date <= range.to;
}

function count(values: string[]): [string, number][] {
  const totals = new Map<string, number>();
  for (const value of values) totals.set(value, (totals.get(value) ?? 0) + 1);
  return [...totals].sort((a, b) => b[1] - a[1]);
}

export class FakeOrderOrigins implements OrderOrigins {
  orders: { source: string; orders: number }[] = [];

  async bySource(): Promise<{ source: string; orders: number }[]> {
    return this.orders;
  }
}

export class FakeProductSource implements ProductSource {
  products: { id: string; name: string; slug: string; imageId: string | null; published: boolean; soldOut: boolean }[] = [];

  async byIds(ids: readonly string[]) {
    return this.products.filter((product) => ids.includes(product.id));
  }
}
