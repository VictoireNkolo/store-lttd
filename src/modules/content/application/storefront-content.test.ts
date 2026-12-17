import { beforeEach, describe, expect, it } from "vitest";
import type { MediaLookup, MediaView } from "@/modules/media/ports/media-lookup";
import { fixedClock } from "@/shared/kernel/clock";
import { InMemoryNavigationRepository } from "../testing/in-memory-content";
import { InMemoryHomeRepository } from "../testing/in-memory-home";
import { InMemoryPopularSearches } from "../testing/in-memory-popular-searches";
import { StorefrontContent } from "./storefront-content";
import type { CampaignAnnouncement } from "../ports/content-availability";
import type { VisibilityFacts } from "./navigation";

const noFacts: VisibilityFacts = { campaignActive: false, awardsPublished: true, partnersPublished: true, ambassadorsDisplayable: true };
const mediaLookup: MediaLookup = {
  viewsOf: async (ids) => ids.map((id): MediaView => ({ id, revision: 1, kind: "image", alt: `alt ${id}`, width: 100, height: 100, openGraphUrl: null })),
};

describe("StorefrontContent", () => {
  let navigation: InMemoryNavigationRepository;
  let home: InMemoryHomeRepository;
  let popularSearches: InMemoryPopularSearches;
  let facts: VisibilityFacts;
  let campaignMessages: CampaignAnnouncement[];
  let content: StorefrontContent;

  beforeEach(() => {
    navigation = new InMemoryNavigationRepository();
    home = new InMemoryHomeRepository();
    facts = { ...noFacts };
    campaignMessages = [];
    popularSearches = new InMemoryPopularSearches();
    content = new StorefrontContent({ navigation, home, popularSearches, availability: { facts: async () => facts, campaignAnnouncements: async () => campaignMessages },media: mediaLookup, clock: fixedClock(new Date("2026-12-15T12:00:00Z")) });
  });

  it("[BO-06.3] keeps only the announcements in their period, at most three", async () => {
    const base = { link: "", color: "standard" as const, status: "published" as const, endsAt: null };
    await home.announcements.save(null, { ...base, text: "future", startsAt: new Date("2027-01-01") });
    for (const text of ["a", "b", "c", "d"]) await home.announcements.save(null, { ...base, text, startsAt: null });
    await home.announcements.save(null, { ...base, text: "expired", startsAt: null, endsAt: new Date("2026-12-01") });

    const { announcements } = await content.shell();

    expect(announcements.map((item) => item.text)).toEqual(["a", "b", "c"]);
  });

  it("[FO-05.1] shows the message of an active campaign first, in red, within the three-message limit", async () => {
    const base = { link: "", color: "standard" as const, status: "published" as const, endsAt: null, startsAt: null };
    for (const text of ["a", "b", "c"]) await home.announcements.save(null, { ...base, text });
    campaignMessages = [{ id: "soldes-fin-annee", text: "Soldes : jusqu'à -30 %", link: "/soldes" }];

    const { announcements } = await content.shell();

    expect(announcements.map((item) => item.text)).toEqual(["Soldes : jusqu'à -30 %", "a", "b"]);
    expect(announcements[0]).toMatchObject({ link: "/soldes", external: false, color: "red" });
  });

  it("[FO-01.3] hides the sales entry until a campaign is active", async () => {
    await navigation.entries.save(null, { placement: "main", label: "Soldes", targetKind: "campaign", targetValue: "", visibility: "campaignActive", parentId: null, status: "published" }, "u");

    expect((await content.shell()).mainMenu).toHaveLength(0);
    facts.campaignActive = true;
    expect((await content.shell()).mainMenu.map((node) => node.label)).toEqual(["Soldes"]);
  });

  it("[FO-01.8] gives the popular searches in the order set in the admin, none when the list is empty", async () => {
    expect((await content.shell()).popularSearches).toEqual([]);
    await popularSearches.save(null, { term: "Hoodie" });
    await popularSearches.save(null, { term: "Sacoche" });
    const [hoodie] = await popularSearches.list();
    await popularSearches.move(hoodie!.id, "down");

    expect((await content.shell()).popularSearches).toEqual(["Sacoche", "Hoodie"]);
  });

  it("[FO-01.4] carries the padlock and credit settings of the footer", async () => {
    await navigation.saveFooter({ showAdminAccess: false, creditText: "Made by Crina Studio" });

    expect((await content.shell()).footer).toMatchObject({ showAdminAccess: false, creditText: "Made by Crina Studio" });
  });

  it("[FO-02.1] returns the enabled sections only, and the live slides with their images", async () => {
    await home.sections.save("series", { title: "Séries", subtitle: "", enabled: false }, "u");
    await home.slides.save(null, { imageId: "m1", mobileImageId: null, title: "Slide", text: "", buttonLabel: "", link: "", startsAt: null, endsAt: null, status: "published" }, "u");
    await home.slides.save(null, { imageId: "m2", mobileImageId: null, title: "Hidden", text: "", buttonLabel: "", link: "", startsAt: null, endsAt: null, status: "hidden" }, "u");

    const result = await content.home();

    expect(result.sections.map((section) => section.key)).not.toContain("series");
    expect(result.slides).toHaveLength(1);
    expect(result.slides[0]?.image?.alt).toBe("alt m1");
  });

  describe("signed preview of a slide or a banner (decision of 17 Dec 2026)", () => {
    it("[BO-03.5] returns a hidden or scheduled slide as the visitor would see it, with its images", async () => {
      const id = await home.slides.save(null, { imageId: "m2", mobileImageId: "m3", title: "Bientôt", text: "Texte", buttonLabel: "Voir", link: "/store", startsAt: new Date("2027-01-01"), endsAt: null, status: "hidden" }, "u");

      expect(await content.previewSlide(id)).toMatchObject({ id, title: "Bientôt", text: "Texte", buttonLabel: "Voir", link: "/store", image: { alt: "alt m2" }, mobileImage: { alt: "alt m3" } });
      expect(await content.previewSlide("unknown")).toBeNull();
    });

    it("[BO-03.5] returns a hidden banner with its placement, and null for an unknown one", async () => {
      const id = await home.banners.save(null, { placement: "store", name: "Interne", imageId: "m1", mobileImageId: null, title: "Titre", text: "", buttonLabel: "", link: "", startsAt: null, endsAt: new Date("2026-01-01"), status: "hidden" }, "u");

      expect(await content.previewBanner(id)).toMatchObject({ placement: "store", banner: { id, title: "Titre", image: { alt: "alt m1" }, mobileImage: null } });
      expect(await content.previewBanner("unknown")).toBeNull();
    });
  });
});
