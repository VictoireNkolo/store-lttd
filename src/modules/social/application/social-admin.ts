import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { assertUsableMedia, type MediaUsability, type ReferencedMediaKind } from "@/shared/kernel/media-references";
import { safeHref } from "@/shared/kernel/rich-text";
import type { ShareSettingsRepository, SocialAccountRepository, SocialPostRepository } from "../ports/social-repositories";
import { validateShareSettings, type ShareSettings } from "./share";
import { SocialAccountInvalid, SocialNotFound, SocialPostInvalid } from "./social-errors";
import { POST_TEXT_MAX, POST_TITLE_MAX, SOCIAL_NETWORKS, type AccountInput, type NetworkStatus, type PostInput, type SocialAccount, type SocialNetwork, type SocialPost } from "./social";

// Gallery pictures and the picture of a publication are photos, never a PDF or an SVG (BO-07 §5).
const PHOTO: readonly ReferencedMediaKind[] = ["image"];

type Actor = { userId: string };
type Dependencies = { accounts: SocialAccountRepository; settings: ShareSettingsRepository; posts: SocialPostRepository; auditLog: AuditLog; media: MediaUsability };

const AUDIT_MODULE = "social";
const ACCOUNT_NAME_MAX = 80;

function isWebAddress(value: string): boolean {
  return /^https?:\/\//i.test(value) && safeHref(value) !== null;
}

type Statuses = Partial<Record<SocialNetwork, NetworkStatus>>;

export class SocialAdmin {
  constructor(private readonly deps: Dependencies) {}

  // BO-08 §1: name, address and visibility. An empty address keeps the account hidden on the storefront (BO-08.5).
  async saveAccount(actor: Actor, id: string, raw: AccountInput): Promise<SocialAccount> {
    const before = await this.deps.accounts.find(id);
    if (!before) throw new SocialNotFound();
    const name = raw.name.trim();
    const url = raw.url.trim();
    if (name.length > ACCOUNT_NAME_MAX) throw new SocialAccountInvalid("name");
    if (url !== "" && !isWebAddress(url)) throw new SocialAccountInvalid("url");

    const saved = await this.deps.accounts.update(id, { name, url, showOnSite: raw.showOnSite }, actor.userId);
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: "socialAccount.updated",
      module: AUDIT_MODULE,
      entityType: "socialAccount",
      entityId: id,
      before: { network: before.network, name: before.name, url: before.url, showOnSite: before.showOnSite },
      after: { network: saved.network, name: saved.name, url: saved.url, showOnSite: saved.showOnSite },
    });
    return saved;
  }

  async moveAccount(actor: Actor, id: string, direction: "up" | "down"): Promise<void> {
    const ids = (await this.deps.accounts.all()).map((account) => account.id);
    const index = ids.indexOf(id);
    if (index < 0) throw new SocialNotFound();
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target] as string, ids[index] as string];
    await this.deps.accounts.reorder(ids);
    await this.deps.auditLog.record({ userId: actor.userId, action: "socialAccount.reordered", module: AUDIT_MODULE, entityType: "socialAccount", after: { order: ids } });
  }

  async saveShareSettings(actor: Actor, raw: ShareSettings): Promise<ShareSettings> {
    const settings = validateShareSettings(raw);
    await assertUsableMedia(this.deps.media, settings.galleryIds, { kinds: PHOTO });
    const before = await this.deps.settings.get();
    await this.deps.settings.save(settings, actor.userId);
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: "shareSettings.updated",
      module: AUDIT_MODULE,
      entityType: "shareSettings",
      before: { ...before },
      after: { ...settings },
    });
    return settings;
  }

  async savePost(actor: Actor, id: string | null, raw: PostInput): Promise<SocialPost> {
    const input = await this.validatedPost(raw);
    const before = id ? await this.deps.posts.find(id) : null;
    if (id && !before) throw new SocialNotFound();

    const statuses: Statuses = {};
    for (const network of input.networks) {
      const previous = before?.statusByNetwork[network];
      statuses[network] = previous?.status === "published" ? previous : { status: input.scheduledAt ? "scheduled" : "draft" };
    }
    const saved = await this.deps.posts.save(id, input, statuses, actor.userId);
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: id ? "socialPost.updated" : "socialPost.created",
      module: AUDIT_MODULE,
      entityType: "socialPost",
      entityId: saved.id,
      before: before ? { title: before.title, networks: before.networks, scheduledAt: before.scheduledAt?.toISOString() ?? null } : undefined,
      after: { title: saved.title, networks: saved.networks, scheduledAt: saved.scheduledAt?.toISOString() ?? null },
    });
    return saved;
  }

  // Manual mode (BO-08 §3): the team published by hand and says so, with an optional link.
  async markPublished(actor: Actor, id: string, network: SocialNetwork, publishedUrl: string | null): Promise<void> {
    const post = await this.deps.posts.find(id);
    if (!post) throw new SocialNotFound();
    if (!post.networks.includes(network)) throw new SocialPostInvalid("networks");
    const link = publishedUrl?.trim() || null;
    if (link && !isWebAddress(link)) throw new SocialPostInvalid("link");

    const statuses: Statuses = { ...post.statusByNetwork, [network]: link ? { status: "published", publishedUrl: link } : { status: "published" } };
    await this.deps.posts.setStatuses(id, statuses);
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: "socialPost.published",
      module: AUDIT_MODULE,
      entityType: "socialPost",
      entityId: id,
      before: { status: post.statusByNetwork[network]?.status ?? null },
      after: { network, status: "published", publishedUrl: link },
    });
  }

  async removePost(actor: Actor, id: string): Promise<void> {
    const post = await this.deps.posts.find(id);
    if (!post) throw new SocialNotFound();
    await this.deps.posts.remove(id);
    await this.deps.auditLog.record({ userId: actor.userId, action: "socialPost.deleted", module: AUDIT_MODULE, entityType: "socialPost", entityId: id, before: { title: post.title, networks: post.networks } });
  }

  private async validatedPost(raw: PostInput): Promise<PostInput> {
    const title = raw.title.trim();
    if (title === "" || title.length > POST_TITLE_MAX) throw new SocialPostInvalid("title");
    const known = new Set<string>(SOCIAL_NETWORKS);
    if (raw.networks.length === 0 || raw.networks.some((network) => !known.has(network)) || new Set(raw.networks).size !== raw.networks.length) throw new SocialPostInvalid("networks");

    const texts: Record<string, string> = {};
    for (const [key, value] of Object.entries(raw.texts)) {
      const text = value.trim();
      if (text.length > POST_TEXT_MAX) throw new SocialPostInvalid("text");
      if (text !== "" && (key === "default" || known.has(key))) texts[key] = text;
    }
    if (!texts.default) throw new SocialPostInvalid("text");

    const link = raw.link?.trim() || null;
    if (link && !isWebAddress(link)) throw new SocialPostInvalid("link");
    if (raw.scheduledAt && Number.isNaN(raw.scheduledAt.getTime())) throw new SocialPostInvalid("date");
    if (raw.sourceMediaId) await assertUsableMedia(this.deps.media, [raw.sourceMediaId], { kinds: PHOTO });
    return { ...raw, title, link, texts };
  }
}

