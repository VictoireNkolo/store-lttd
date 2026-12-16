import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { MediaNotUsable } from "@/shared/kernel/media-references";
import { FakeOrderOrigins, FakeProductSource, InMemoryShareSettings, InMemorySocialAccounts, InMemorySocialEvents, InMemorySocialPosts } from "../testing/in-memory-social";
import { DEFAULT_SHARE_SETTINGS } from "./share";
import { ShareSettingsInvalid, SocialAccountInvalid, SocialNotFound, SocialPostInvalid } from "./social-errors";
import { SocialAdmin } from "./social-admin";
import { SocialStatsService } from "./social-stats";
import { StoredPublishedSocial } from "./stored-published-social";
import type { PostInput } from "./social";

const actor = { userId: "user-1" };

function postInput(overrides: Partial<PostInput> = {}): PostInput {
  return {
    title: "Hoodie Les Horloges",
    contentType: "product",
    contentId: "p1",
    link: "https://ltdd.example/store/produit/hoodie-les-horloges",
    networks: ["facebook", "instagram"],
    texts: { default: "Hoodie – 15 000 FCFA {lien} #LTDD #LeTempsDeDieu" },
    sourceMediaId: null,
    scheduledAt: null,
    ...overrides,
  };
}

describe("SocialAdmin", () => {
  let accounts: InMemorySocialAccounts;
  let settings: InMemoryShareSettings;
  let posts: InMemorySocialPosts;
  let auditLog: InMemoryAuditLog;
  let mediaUsable: boolean;
  let admin: SocialAdmin;

  beforeEach(() => {
    accounts = new InMemorySocialAccounts();
    settings = new InMemoryShareSettings();
    posts = new InMemorySocialPosts();
    auditLog = new InMemoryAuditLog();
    mediaUsable = true;
    admin = new SocialAdmin({
      accounts,
      settings,
      posts,
      auditLog,
      media: { usabilityOf: async (ids) => (mediaUsable ? ids.map((id) => ({ id, hasAlt: true, kind: id.endsWith(".pdf") ? ("pdf" as const) : id.endsWith(".svg") ? ("svg" as const) : ("image" as const) })) : []) },
    });
  });

  describe("accounts", () => {
    it("[BO-08.5] an account without an address is not published, one with an address is", async () => {
      const published = new StoredPublishedSocial(accounts, settings);
      await admin.saveAccount(actor, "acc-facebook", { name: "LTDD", url: "https://www.facebook.com/ltdd", showOnSite: true });
      expect((await published.accounts()).map((account) => account.network)).toEqual(["facebook"]);
    });

    it("hides an account switched off on the site, and follows the order", async () => {
      const published = new StoredPublishedSocial(accounts, settings);
      await admin.saveAccount(actor, "acc-facebook", { name: "LTDD", url: "https://www.facebook.com/ltdd", showOnSite: true });
      await admin.saveAccount(actor, "acc-instagram", { name: "LTDD", url: "https://www.instagram.com/ltdd", showOnSite: true });
      await admin.moveAccount(actor, "acc-instagram", "up");
      expect((await published.accounts()).map((account) => account.network)).toEqual(["instagram", "facebook"]);
      await admin.saveAccount(actor, "acc-instagram", { name: "LTDD", url: "https://www.instagram.com/ltdd", showOnSite: false });
      expect((await published.accounts()).map((account) => account.network)).toEqual(["facebook"]);
    });

    it("refuses an address that is not http(s) and records before and after", async () => {
      await expect(admin.saveAccount(actor, "acc-facebook", { name: "x", url: "javascript:alert(1)", showOnSite: true })).rejects.toThrow(SocialAccountInvalid);
      await expect(admin.saveAccount(actor, "missing", { name: "x", url: "", showOnSite: true })).rejects.toThrow(SocialNotFound);
      await admin.saveAccount(actor, "acc-facebook", { name: "LTDD", url: "https://www.facebook.com/ltdd", showOnSite: true });
      expect(auditLog.entries.at(-1)).toMatchObject({ action: "socialAccount.updated", module: "social", before: { url: "" }, after: { url: "https://www.facebook.com/ltdd" } });
    });
  });

  describe("share settings", () => {
    it("[BO-08.4] applies the new channels, order and hashtags, and records the change", async () => {
      await admin.saveShareSettings(actor, { ...DEFAULT_SHARE_SETTINGS, channels: ["copy", "x"], hashtags: "#LTDD" });
      const read = await new StoredPublishedSocial(accounts, settings).shareSettings();
      expect(read.channels).toEqual(["copy", "x"]);
      expect(read.hashtags).toBe("#LTDD");
      expect(auditLog.entries.at(-1)).toMatchObject({ action: "shareSettings.updated", before: { channels: DEFAULT_SHARE_SETTINGS.channels }, after: { channels: ["copy", "x"] } });
    });

    it("[BO-08.4] refuses the former hashtag and keeps the stored settings", async () => {
      await expect(admin.saveShareSettings(actor, { ...DEFAULT_SHARE_SETTINGS, hashtags: "#ToujoursBienTravaillerEtAttendre" })).rejects.toThrow(ShareSettingsInvalid);
      expect(settings.settings.hashtags).toBe("#LTDD #LeTempsDeDieu");
      expect(auditLog.entries).toHaveLength(0);
    });

    it("refuses an unknown media in the home gallery", async () => {
      mediaUsable = false;
      await expect(admin.saveShareSettings(actor, { ...DEFAULT_SHARE_SETTINGS, galleryIds: ["m1"] })).rejects.toThrow(MediaNotUsable);
    });
  });

  it("[BO-07 §5] refuses a PDF or an SVG in the home gallery and as the picture of a publication", async () => {
    await expect(admin.saveShareSettings(actor, { ...DEFAULT_SHARE_SETTINGS, galleryIds: ["photo", "flyer.pdf"] })).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.savePost(actor, null, postInput({ sourceMediaId: "logo.svg" }))).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.savePost(actor, null, postInput({ sourceMediaId: "photo" }))).resolves.toBeDefined();
  });

  describe("manual publications", () => {
    it("creates a draft per network, or scheduled when a date is given", async () => {
      const draft = await admin.savePost(actor, null, postInput());
      expect(draft.statusByNetwork).toEqual({ facebook: { status: "draft" }, instagram: { status: "draft" } });
      const scheduled = await admin.savePost(actor, null, postInput({ scheduledAt: new Date("2026-12-20T09:00:00Z") }));
      expect(scheduled.statusByNetwork.facebook?.status).toBe("scheduled");
      expect(auditLog.entries.at(-1)).toMatchObject({ action: "socialPost.created", module: "social" });
    });

    it("[BO-08.3] marks a network as published with an optional link, and keeps it published after an edit", async () => {
      const post = await admin.savePost(actor, null, postInput());
      await admin.markPublished(actor, post.id, "facebook", "https://facebook.com/ltdd/posts/1");
      await admin.markPublished(actor, post.id, "instagram", null);
      const edited = await admin.savePost(actor, post.id, postInput({ scheduledAt: new Date("2026-12-21T09:00:00Z") }));
      expect(edited.statusByNetwork).toEqual({ facebook: { status: "published", publishedUrl: "https://facebook.com/ltdd/posts/1" }, instagram: { status: "published" } });
    });

    it("refuses a network that is not part of the post, a bad link and an empty text", async () => {
      const post = await admin.savePost(actor, null, postInput());
      await expect(admin.markPublished(actor, post.id, "tiktok", null)).rejects.toThrow(SocialPostInvalid);
      await expect(admin.markPublished(actor, post.id, "facebook", "javascript:x")).rejects.toThrow(SocialPostInvalid);
      await expect(admin.savePost(actor, null, postInput({ texts: { default: " " } }))).rejects.toThrow(SocialPostInvalid);
      await expect(admin.savePost(actor, null, postInput({ networks: [] }))).rejects.toThrow(SocialPostInvalid);
      await expect(admin.savePost(actor, "nope", postInput())).rejects.toThrow(SocialNotFound);
    });

    it("deletes a publication and records it", async () => {
      const post = await admin.savePost(actor, null, postInput());
      await admin.removePost(actor, post.id);
      expect(posts.rows).toHaveLength(0);
      expect(auditLog.entries.at(-1)).toMatchObject({ action: "socialPost.deleted", before: { title: "Hoodie Les Horloges" } });
    });

    it("[BO-08.3] flags a scheduled publication whose product is hidden", async () => {
      const products = new FakeProductSource();
      products.products = [{ id: "p1", name: "Hoodie", slug: "hoodie", imageId: null, published: false, soldOut: false }];
      await admin.savePost(actor, null, postInput({ scheduledAt: new Date("2026-12-20T09:00:00Z") }));
      const alerts = await new SocialStatsService({ events: new InMemorySocialEvents(), orders: new FakeOrderOrigins() }).alertsFor(await posts.list(), products);
      expect(alerts).toEqual({ "post-1": "hidden" });
    });

    it("[BO-08.3] flags a pending publication whose product has no stock left, but not a published one nor a product in stock", async () => {
      const products = new FakeProductSource();
      products.products = [{ id: "p1", name: "Hoodie", slug: "hoodie", imageId: null, published: true, soldOut: true }];
      const stats = new SocialStatsService({ events: new InMemorySocialEvents(), orders: new FakeOrderOrigins() });
      const draft = await admin.savePost(actor, null, postInput({ scheduledAt: new Date("2026-12-20T09:00:00Z") }));
      expect(await stats.alertsFor(await posts.list(), products)).toEqual({ [draft.id]: "soldOut" });

      await admin.markPublished(actor, draft.id, "facebook", null);
      await admin.markPublished(actor, draft.id, "instagram", null);
      expect(await stats.alertsFor(await posts.list(), products)).toEqual({});

      products.products = [{ id: "p1", name: "Hoodie", slug: "hoodie", imageId: null, published: true, soldOut: false }];
      await admin.savePost(actor, null, postInput({ title: "Autre" }));
      expect(await stats.alertsFor(await posts.list(), products)).toEqual({});
    });
  });
});

describe("SocialStatsService", () => {
  const range = { from: new Date("2026-12-01T00:00:00Z"), to: new Date("2026-12-31T23:59:59Z") };

  it("[BO-08 §4] counts visits and transmitted orders by origin network, with shares by channel", async () => {
    const events = new InMemorySocialEvents();
    const orders = new FakeOrderOrigins();
    const stats = new SocialStatsService({ events, orders });
    await events.recordVisit({ source: "facebook", medium: "partage", campaign: "produit" });
    await events.recordVisit({ source: "facebook", medium: "partage", campaign: "produit" });
    await events.recordVisit({ source: "whatsapp", medium: "partage", campaign: "produit" });
    await events.recordShare({ channel: "whatsapp", contentType: "product", contentId: "p1" });
    await events.recordShare({ channel: "copy", contentType: "product", contentId: "p1" });
    orders.orders = [{ source: "facebook", orders: 1 }, { source: "tiktok", orders: 2 }];

    const result = await stats.overview(range);
    expect(result.byNetwork).toEqual([
      { source: "facebook", visits: 2, orders: 1 },
      { source: "tiktok", visits: 0, orders: 2 },
      { source: "whatsapp", visits: 1, orders: 0 },
    ]);
    expect(result.sharesByChannel).toHaveLength(2);
    expect(result.topShared[0]).toEqual({ contentType: "product", contentId: "p1", count: 2 });
  });

  it("records a share only for a known channel and content type, and a visit only with a source", async () => {
    const events = new InMemorySocialEvents();
    const stats = new SocialStatsService({ events, orders: new FakeOrderOrigins() });
    await stats.recordShare({ channel: "myspace", contentType: "product", contentId: "p1" });
    await stats.recordShare({ channel: "copy", contentType: "basket", contentId: "p1" });
    await stats.recordVisit({ source: "", medium: "", campaign: "" });
    expect(events.shares).toHaveLength(0);
    expect(events.visits).toHaveLength(0);
    await stats.recordShare({ channel: "copy", contentType: "product", contentId: "p1" });
    await stats.recordVisit({ source: "Facebook", medium: "partage", campaign: "produit" });
    expect(events.shares).toHaveLength(1);
    expect(events.visits[0]?.source).toBe("facebook");
  });
});
