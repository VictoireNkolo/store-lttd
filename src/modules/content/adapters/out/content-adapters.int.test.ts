import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { contentAdmin, disconnect } from "@/composition-root";
import { systemClock } from "@/shared/kernel/clock";
import { StorefrontContent } from "../../application/storefront-content";
import { PrismaHomeRepository } from "./prisma-home-repository";
import { PrismaNavigationRepository } from "./prisma-navigation-repository";
import { PrismaPopularSearchRepository } from "./prisma-popular-search-repository";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaContentMediaUsage } from "./prisma-content-media-usage";

const actor = { userId: "integration-user" };

// Slides take an existing photo with its alternative text (BO-07 §5).
const SLIDE_MEDIA = "content-int-media-x";

async function clean() {
  await prisma.auditLogEntry.deleteMany();
  await prisma.menuEntry.deleteMany();
  await prisma.footerConfig.deleteMany();
  await prisma.homeSection.deleteMany();
  await prisma.heroSlide.deleteMany();
  await prisma.announcementMessage.deleteMany();
  await prisma.banner.deleteMany();
  await prisma.trustItem.deleteMany();
  await prisma.homeSetting.deleteMany();
  await prisma.media.deleteMany({ where: { id: SLIDE_MEDIA } });
}

const entry = (label: string, overrides: Record<string, unknown> = {}) => ({
  placement: "main" as const,
  label,
  targetKind: "store" as const,
  targetValue: "",
  visibility: "always" as const,
  parentId: null,
  status: "published" as const,
  ...overrides,
});

describe("content adapters against PostgreSQL", () => {
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await disconnect();
  });

  it("[FO-01.2] orders menu entries, moves them among their siblings and journals the writes", async () => {
    const first = await contentAdmin.navigationWrite((admin) => admin.saveEntry(actor, null, entry("First")));
    const second = await contentAdmin.navigationWrite((admin) => admin.saveEntry(actor, null, entry("Second")));
    await contentAdmin.navigationWrite((admin) => admin.saveEntry(actor, null, entry("Footer link", { placement: "footerHelp" })));

    await contentAdmin.navigationWrite((admin) => admin.reorderEntries(actor, [second, first]));

    const main = (await contentAdmin.navigation.entries.list()).filter((row) => row.placement === "main");
    expect(main.map((row) => row.label)).toEqual(["Second", "First"]);
    expect(first).not.toBe(second);
    expect(await prisma.auditLogEntry.count({ where: { action: { startsWith: "menuEntry." } } })).toBe(4);
  });

  it("[BO-03.2] stores the new order of the entries of one level, and refuses a list that is not the whole level", async () => {
    const first = await contentAdmin.navigationWrite((admin) => admin.saveEntry(actor, null, entry("First")));
    const second = await contentAdmin.navigationWrite((admin) => admin.saveEntry(actor, null, entry("Second")));
    const third = await contentAdmin.navigationWrite((admin) => admin.saveEntry(actor, null, entry("Third")));
    const footer = await contentAdmin.navigationWrite((admin) => admin.saveEntry(actor, null, entry("Footer link", { placement: "footerHelp" })));

    await contentAdmin.navigationWrite((admin) => admin.reorderEntries(actor, [third, first, second]));

    const main = (await contentAdmin.navigation.entries.list()).filter((row) => row.placement === "main");
    expect(main.map((row) => row.label)).toEqual(["Third", "First", "Second"]);
    await expect(contentAdmin.navigationWrite((admin) => admin.reorderEntries(actor, [first, second]))).rejects.toMatchObject({ code: "ITEM_ORDER_STALE" });
    await expect(contentAdmin.navigationWrite((admin) => admin.reorderEntries(actor, [first, second, footer]))).rejects.toMatchObject({ code: "ITEM_ORDER_STALE" });
    expect(await prisma.auditLogEntry.count({ where: { action: "menuEntry.reordered" } })).toBe(1);
  });

  it("[BO-03.2] writes a new order inside the transaction of the action: a failure after it leaves the order as it was", async () => {
    const first = await contentAdmin.navigationWrite((admin) => admin.saveEntry(actor, null, entry("First")));
    const second = await contentAdmin.navigationWrite((admin) => admin.saveEntry(actor, null, entry("Second")));

    await expect(
      contentAdmin.navigationWrite(async (admin) => {
        await admin.reorderEntries(actor, [second, first]);
        throw new Error("the action failed after the order was written");
      }),
    ).rejects.toThrow("failed after");

    const main = (await contentAdmin.navigation.entries.list()).filter((row) => row.placement === "main");
    expect(main.map((row) => row.label)).toEqual(["First", "Second"]);
    expect(await prisma.auditLogEntry.count({ where: { action: "menuEntry.reordered" } })).toBe(0);
  });

  it("deletes the sub-entries with their parent", async () => {
    const parent = await contentAdmin.navigationWrite((admin) => admin.saveEntry(actor, null, entry("Parent")));
    await contentAdmin.navigationWrite((admin) => admin.saveEntry(actor, null, entry("Child", { parentId: parent })));

    await contentAdmin.navigationWrite((admin) => admin.deleteEntry(actor, parent));

    expect(await prisma.menuEntry.count()).toBe(0);
  });

  it("[BO-07.5] stores the footer texts and the credit apart, each under its own journal module", async () => {
    await contentAdmin.navigationWrite((admin) => admin.saveFooterTexts(actor, { presentation: "p", copyright: "c", showAdminAccess: false, showSocialInMobile: true }));
    await contentAdmin.navigationWrite((admin) => admin.saveCredit(actor, { creditText: "Made by Crina Studio", creditUrl: "https://crinastudio.com/", creditNewTab: true }));

    const footer = await contentAdmin.navigation.footer();
    expect(footer).toMatchObject({ showAdminAccess: false, creditText: "Made by Crina Studio" });
    expect((await prisma.auditLogEntry.findMany({ select: { module: true } })).map((row) => row.module).sort()).toEqual(["credit", "menus"]);
  });

  it("[BO-06.3] serves an announcement only inside its period", async () => {
    const day = (value: string) => new Date(`${value}T00:00:00+01:00`);
    await contentAdmin.homeWrite((admin) => admin.saveAnnouncement(actor, null, { text: "Past", link: "", color: "standard", startsAt: day("2020-01-01"), endsAt: day("2020-01-31"), status: "published" }));
    await contentAdmin.homeWrite((admin) => admin.saveAnnouncement(actor, null, { text: "Always", link: "", color: "red", startsAt: null, endsAt: null, status: "published" }));

    const content = new StorefrontContent({
      navigation: new PrismaNavigationRepository(prisma),
      home: new PrismaHomeRepository(prisma),
      popularSearches: new PrismaPopularSearchRepository(prisma),
      availability: { facts: async () => ({ campaignActive: false, awardsPublished: true, partnersPublished: true, ambassadorsDisplayable: true }), campaignAnnouncements: async () => [] },
      media: { viewsOf: async () => [] },
      clock: systemClock,
    });
    const { announcements } = await content.shell();

    expect(announcements.map((item) => item.text)).toEqual(["Always"]);
  });

  it("[BO-06.2] keeps the section order, the slider settings and the media usage of a slide", async () => {
    await prisma.homeSection.createMany({ data: [{ key: "hero", position: 1 }, { key: "series", position: 2 }] });
    await contentAdmin.homeWrite((admin) => admin.moveSection(actor, "series", "up"));
    await contentAdmin.homeWrite((admin) => admin.saveSettings(actor, "slider", { durationSeconds: 8, transitionSeconds: 2.2, type: "blur", direction: "rightToLeft", autoplay: true, pauseOnHover: true }));
    await prisma.media.create({ data: { id: SLIDE_MEDIA, originalName: "slide.jpg", mime: "image/jpeg", sizeKb: 10, alt: "Slide" } });
    const slideId = await contentAdmin.homeWrite((admin) => admin.saveSlide(actor, null, { imageId: SLIDE_MEDIA, mobileImageId: null, title: "Slide", text: "", buttonLabel: "", link: "/store", startsAt: null, endsAt: null, status: "published" }));

    expect((await contentAdmin.home.sections.list()).map((section) => section.key)).toEqual(["series", "hero"]);
    expect((await contentAdmin.home.settings("slider")).durationSeconds).toBe(8);
    const usages = await new PrismaContentMediaUsage(prisma).usagesOf([SLIDE_MEDIA]);
    expect(usages).toMatchObject([{ entityId: slideId, field: "image", module: "content" }]);
  });
});
