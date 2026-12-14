import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { disconnect, social } from "@/composition-root";
import { DEFAULT_SHARE_SETTINGS } from "@/modules/social/application/share";
import { prisma } from "@/shared/persistence/prisma-client";

const actor = { userId: "user-1" };

async function reset(): Promise<void> {
  await prisma.socialAccount.deleteMany();
  await prisma.shareSettings.deleteMany();
  await prisma.socialPost.deleteMany();
  await prisma.share.deleteMany();
  await prisma.socialVisit.deleteMany();
  await prisma.auditLogEntry.deleteMany();
  await prisma.order.deleteMany({ where: { reference: { startsWith: "SOC-" } } });
  await prisma.socialAccount.createMany({
    data: [
      { network: "facebook", name: "", url: "", position: 0 },
      { network: "instagram", name: "", url: "", position: 1 },
    ],
  });
}

describe("social adapters against PostgreSQL", () => {
  // The seeded accounts and settings are put back at the end: the E2E suite builds the application on this database.
  let seededAccounts: Awaited<ReturnType<typeof prisma.socialAccount.findMany>> = [];
  let seededSettings: Awaited<ReturnType<typeof prisma.shareSettings.findMany>> = [];

  beforeAll(async () => {
    seededAccounts = await prisma.socialAccount.findMany();
    seededSettings = await prisma.shareSettings.findMany();
  });
  beforeEach(reset);
  afterAll(async () => {
    await reset();
    await prisma.socialAccount.deleteMany();
    await prisma.socialAccount.createMany({ data: seededAccounts });
    for (const settings of seededSettings) await prisma.shareSettings.create({ data: { ...settings, templates: settings.templates ?? {} } });
    await disconnect();
  });

  it("[BO-08.5] saves an account, reorders, and only accounts with an address are public", async () => {
    const [facebook, instagram] = await social.accounts.all();
    await social.admin((admin) => admin.saveAccount(actor, (facebook as { id: string }).id, { name: "LTDD", url: "https://www.facebook.com/ltdd", showOnSite: true }));
    await social.admin((admin) => admin.saveAccount(actor, (instagram as { id: string }).id, { name: "LTDD", url: "https://www.instagram.com/ltdd", showOnSite: true }));
    await social.admin((admin) => admin.moveAccount(actor, (instagram as { id: string }).id, "up"));
    expect((await social.accounts.all()).map((account) => account.network)).toEqual(["instagram", "facebook"]);
    await social.admin((admin) => admin.saveAccount(actor, (facebook as { id: string }).id, { name: "LTDD", url: "", showOnSite: true }));
    const visible = (await social.accounts.all()).filter((account) => account.url !== "");
    expect(visible.map((account) => account.network)).toEqual(["instagram"]);
    expect(await prisma.auditLogEntry.count({ where: { module: "social" } })).toBe(4);
  });

  it("[BO-08.4] stores the share settings, keeps the order of the channels and refuses the former hashtag", async () => {
    await social.admin((admin) => admin.saveShareSettings(actor, { ...DEFAULT_SHARE_SETTINGS, channels: ["copy", "whatsapp"], hashtags: "#LTDD" }));
    const read = await social.settings.get();
    expect(read.channels).toEqual(["copy", "whatsapp"]);
    expect(read.templates.product).toBe(DEFAULT_SHARE_SETTINGS.templates.product);
    await expect(social.admin((admin) => admin.saveShareSettings(actor, { ...DEFAULT_SHARE_SETTINGS, hashtags: "#ToujoursBienTravaillerEtAttendre" }))).rejects.toThrow();
    expect((await social.settings.get()).hashtags).toBe("#LTDD");
  });

  it("[BO-08.3] creates a publication, marks a network published and deletes it", async () => {
    const post = await social.admin((admin) =>
      admin.savePost(actor, null, { title: "Hoodie", contentType: "product", contentId: "p1", link: "https://ltdd.example/x", networks: ["facebook", "instagram"], texts: { default: "Texte {lien}" }, sourceMediaId: null, scheduledAt: new Date("2026-12-20T09:00:00Z") }),
    );
    await social.admin((admin) => admin.markPublished(actor, post.id, "facebook", "https://facebook.com/ltdd/posts/1"));
    const read = await social.posts.find(post.id);
    expect(read?.statusByNetwork).toEqual({ facebook: { status: "published", publishedUrl: "https://facebook.com/ltdd/posts/1" }, instagram: { status: "scheduled" } });
    await social.admin((admin) => admin.removePost(actor, post.id));
    expect(await social.posts.list()).toHaveLength(0);
  });

  it("[BO-08 §4] counts visits, shares and orders by origin network", async () => {
    const range = { from: new Date(Date.now() - 3_600_000), to: new Date(Date.now() + 3_600_000) };
    await social.stats.recordVisit({ source: "Facebook", medium: "partage", campaign: "produit" });
    await social.stats.recordVisit({ source: "facebook", medium: "partage", campaign: "produit" });
    await social.stats.recordShare({ channel: "whatsapp", contentType: "product", contentId: "p1" });
    await prisma.order.create({
      data: { reference: "SOC-261214-0001", customerName: "A", customerPhone: "237600000000", fulfillment: "pickup", subtotal: 0, discount: 0, total: 0, whatsAppMessage: "x", utmSource: { utm_source: "Facebook", utm_medium: "partage" } },
    });
    const overview = await social.stats.overview(range);
    expect(overview.byNetwork.find((row) => row.source === "facebook")).toEqual({ source: "facebook", visits: 2, orders: 1 });
    expect(overview.sharesByChannel).toEqual([{ channel: "whatsapp", count: 1 }]);
    expect(overview.topShared).toEqual([{ contentType: "product", contentId: "p1", count: 1 }]);
  });
});
