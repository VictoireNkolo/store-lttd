import type { ShareSettings } from "../application/share";
import type { AccountInput, NetworkStatus, PostInput, SocialAccount, SocialNetwork, SocialPost, StatsRange } from "../application/social";

export interface SocialAccountRepository {
  // In display order.
  all(): Promise<SocialAccount[]>;
  find(id: string): Promise<SocialAccount | null>;
  update(id: string, input: AccountInput, userId: string): Promise<SocialAccount>;
  // Positions follow the order of the identifiers.
  reorder(orderedIds: string[]): Promise<void>;
}

export interface ShareSettingsRepository {
  get(): Promise<ShareSettings>;
  save(settings: ShareSettings, userId: string): Promise<void>;
}

export interface SocialPostRepository {
  // Most recent first.
  list(): Promise<SocialPost[]>;
  find(id: string): Promise<SocialPost | null>;
  save(id: string | null, input: PostInput, statusByNetwork: Partial<Record<SocialNetwork, NetworkStatus>>, authorId: string): Promise<SocialPost>;
  setStatuses(id: string, statusByNetwork: Partial<Record<SocialNetwork, NetworkStatus>>): Promise<void>;
  remove(id: string): Promise<void>;
}

export type ShareEvent = { channel: string; contentType: string; contentId: string };
export type VisitEvent = { source: string; medium: string; campaign: string };

export interface SocialEventRepository {
  recordShare(event: ShareEvent): Promise<void>;
  recordVisit(event: VisitEvent): Promise<void>;
  visitsBySource(range: StatsRange): Promise<{ source: string; count: number }[]>;
  sharesByChannel(range: StatsRange): Promise<{ channel: string; count: number }[]>;
  topShared(range: StatsRange, limit: number): Promise<{ contentType: string; contentId: string; count: number }[]>;
}

// Orders of the orders module grouped by the utm_source remembered at the landing (public port of orders).
export interface OrderOrigins {
  bySource(range: StatsRange): Promise<{ source: string; orders: number }[]>;
}

// Products named by publications: hidden ones, and published ones with no stock left, raise an alert (BO-08 §3).
// Structurally the catalog's ProductDirectory.
export interface ProductSource {
  byIds(ids: readonly string[]): Promise<{ id: string; name: string; slug: string; imageId: string | null; published: boolean; soldOut: boolean }[]>;
}
