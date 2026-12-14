import type { Prisma, PrismaClient, SocialAccount as AccountRow, SocialPost as PostRow } from "@prisma/client";
import { DEFAULT_SHARE_SETTINGS, SHARE_CHANNELS, SHARE_CONTENT_TYPES, type ShareChannel, type ShareContentType, type ShareSettings } from "../../application/share";
import type { AccountInput, NetworkStatus, PostInput, SocialAccount, SocialNetwork, SocialPost, StatsRange } from "../../application/social";
import type {
  ShareEvent,
  ShareSettingsRepository,
  SocialAccountRepository,
  SocialEventRepository,
  SocialPostRepository,
  VisitEvent,
} from "../../ports/social-repositories";

type Client = PrismaClient | Prisma.TransactionClient;

const SETTINGS_ID = "default";

function toAccount(row: AccountRow): SocialAccount {
  return { id: row.id, network: row.network, name: row.name, url: row.url, showOnSite: row.showOnSite, position: row.position };
}

export class PrismaSocialAccountRepository implements SocialAccountRepository {
  constructor(private readonly client: Client) {}

  async all(): Promise<SocialAccount[]> {
    return (await this.client.socialAccount.findMany({ orderBy: [{ position: "asc" }, { network: "asc" }] })).map(toAccount);
  }

  async find(id: string): Promise<SocialAccount | null> {
    const row = await this.client.socialAccount.findUnique({ where: { id } });
    return row ? toAccount(row) : null;
  }

  async update(id: string, input: AccountInput, userId: string): Promise<SocialAccount> {
    return toAccount(await this.client.socialAccount.update({ where: { id }, data: { ...input, updatedBy: userId } }));
  }

  async reorder(orderedIds: string[]): Promise<void> {
    for (const [position, id] of orderedIds.entries()) await this.client.socialAccount.update({ where: { id }, data: { position } });
  }
}

export class PrismaShareSettingsRepository implements ShareSettingsRepository {
  constructor(private readonly client: Client) {}

  async get(): Promise<ShareSettings> {
    const row = await this.client.shareSettings.findUnique({ where: { id: SETTINGS_ID } });
    if (!row) return structuredClone(DEFAULT_SHARE_SETTINGS);
    const stored = (row.templates ?? {}) as Partial<Record<ShareContentType, string>>;
    const templates = Object.fromEntries(SHARE_CONTENT_TYPES.map((type) => [type, stored[type] ?? DEFAULT_SHARE_SETTINGS.templates[type]])) as Record<ShareContentType, string>;
    const known = new Set<string>(SHARE_CHANNELS);
    return {
      channels: row.channels.filter((channel): channel is ShareChannel => known.has(channel)),
      templates,
      hashtags: row.hashtags,
      defaultImageId: row.defaultImageId,
      galleryIds: row.galleryIds,
    };
  }

  async save(settings: ShareSettings, userId: string): Promise<void> {
    const data = { channels: settings.channels, templates: settings.templates, hashtags: settings.hashtags, defaultImageId: settings.defaultImageId, galleryIds: settings.galleryIds, updatedBy: userId };
    await this.client.shareSettings.upsert({ where: { id: SETTINGS_ID }, create: { id: SETTINGS_ID, ...data }, update: data });
  }
}

type Statuses = Partial<Record<SocialNetwork, NetworkStatus>>;

function toPost(row: PostRow): SocialPost {
  return {
    id: row.id,
    title: row.title,
    contentType: row.contentType,
    contentId: row.contentId,
    link: row.link,
    networks: row.networks as SocialNetwork[],
    texts: row.texts as Record<string, string>,
    sourceMediaId: row.sourceMediaId,
    scheduledAt: row.scheduledAt,
    statusByNetwork: row.statusByNetwork as Statuses,
    authorId: row.authorId,
    createdAt: row.createdAt,
  };
}

function toPostData(input: PostInput) {
  return { ...input, texts: input.texts as Prisma.InputJsonValue };
}

export class PrismaSocialPostRepository implements SocialPostRepository {
  constructor(private readonly client: Client) {}

  async list(): Promise<SocialPost[]> {
    return (await this.client.socialPost.findMany({ orderBy: [{ scheduledAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }] })).map(toPost);
  }

  async find(id: string): Promise<SocialPost | null> {
    const row = await this.client.socialPost.findUnique({ where: { id } });
    return row ? toPost(row) : null;
  }

  async save(id: string | null, input: PostInput, statusByNetwork: Statuses, authorId: string): Promise<SocialPost> {
    const data = { ...toPostData(input), statusByNetwork: statusByNetwork as Prisma.InputJsonValue };
    const row = id
      ? await this.client.socialPost.update({ where: { id }, data })
      : await this.client.socialPost.create({ data: { ...data, authorId } });
    return toPost(row);
  }

  async setStatuses(id: string, statusByNetwork: Statuses): Promise<void> {
    await this.client.socialPost.update({ where: { id }, data: { statusByNetwork: statusByNetwork as Prisma.InputJsonValue } });
  }

  async remove(id: string): Promise<void> {
    await this.client.socialPost.delete({ where: { id } });
  }
}

export class PrismaSocialEventRepository implements SocialEventRepository {
  constructor(private readonly client: Client) {}

  async recordShare(event: ShareEvent): Promise<void> {
    await this.client.share.create({ data: event });
  }

  async recordVisit(event: VisitEvent): Promise<void> {
    await this.client.socialVisit.create({ data: event });
  }

  async visitsBySource(range: StatsRange): Promise<{ source: string; count: number }[]> {
    const rows = await this.client.socialVisit.groupBy({ by: ["source"], where: { createdAt: { gte: range.from, lte: range.to } }, _count: { _all: true } });
    return rows.map((row) => ({ source: row.source, count: row._count._all })).sort((a, b) => b.count - a.count);
  }

  async sharesByChannel(range: StatsRange): Promise<{ channel: string; count: number }[]> {
    const rows = await this.client.share.groupBy({ by: ["channel"], where: { createdAt: { gte: range.from, lte: range.to } }, _count: { _all: true } });
    return rows.map((row) => ({ channel: row.channel, count: row._count._all })).sort((a, b) => b.count - a.count);
  }

  async topShared(range: StatsRange, limit: number): Promise<{ contentType: string; contentId: string; count: number }[]> {
    const rows = await this.client.share.groupBy({
      by: ["contentType", "contentId"],
      where: { createdAt: { gte: range.from, lte: range.to } },
      _count: { _all: true },
      orderBy: { _count: { contentId: "desc" } },
      take: limit,
    });
    return rows.map((row) => ({ contentType: row.contentType, contentId: row.contentId, count: row._count._all }));
  }
}
