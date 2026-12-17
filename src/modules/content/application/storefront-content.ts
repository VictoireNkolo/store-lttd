import type { MediaLookup, MediaView } from "@/modules/media/ports/media-lookup";
import type { Clock } from "@/shared/kernel/clock";
import type { ContentAvailability } from "../ports/content-availability";
import type { HomeRepository } from "../ports/home-repository";
import type { NavigationRepository } from "../ports/navigation-repository";
import type { PopularSearchRepository } from "../ports/popular-search-repository";
import {
  ANNOUNCEMENT_MAX_VISIBLE,
  liveItems,
  type AnnouncementColor,
  type BannerPlacement,
  type BannerRecord,
  type HomeSectionRecord,
  type HomeSettings,
} from "./home-content";
import { buildMenu, isExternalTarget, type FooterConfigRecord, type MenuNode } from "./navigation";

export type AnnouncementView = { id: string; text: string; link: string; external: boolean; color: AnnouncementColor };
export type BannerView = { id: string; title: string; text: string; buttonLabel: string; link: string; image: MediaView | null; mobileImage: MediaView | null };
export type SlideView = BannerView;
export type TrustView = { id: string; icon: string; title: string; text: string };

export type FooterColumnId = "footerShop" | "footerHelp" | "footerBrand";
export type ShellContent = {
  announcements: AnnouncementView[];
  mainMenu: MenuNode[];
  footerColumns: { id: FooterColumnId; links: MenuNode[] }[];
  legalLinks: MenuNode[];
  footer: FooterConfigRecord;
  menuBanners: BannerView[];
  // Terms offered in the search panel before typing, in the order set in the admin.
  popularSearches: string[];
};

export type HomeContent = {
  // Enabled sections, in order.
  sections: HomeSectionRecord[];
  slides: SlideView[];
  trust: TrustView[];
  banners: BannerView[];
  settings: HomeSettings;
};

const FOOTER_COLUMNS: FooterColumnId[] = ["footerShop", "footerHelp", "footerBrand"];

// Reading side of the content module for the storefront (shell, home, banners). Only what is published and
// within its period leaves this class; media are resolved to serializable views.
export class StorefrontContent {
  constructor(
    private readonly deps: {
      navigation: NavigationRepository;
      home: HomeRepository;
      popularSearches: PopularSearchRepository;
      availability: ContentAvailability;
      media: MediaLookup;
      clock: Clock;
    },
  ) {}

  async shell(): Promise<ShellContent> {
    const { navigation, home, availability, clock } = this.deps;
    const now = clock.now();
    const [entries, footer, facts, campaignMessages, announcements, banners, popularSearches] = await Promise.all([
      navigation.entries.list(),
      navigation.footer(),
      availability.facts(),
      availability.campaignAnnouncements(),
      home.announcements.list(),
      home.banners.list(),
      this.deps.popularSearches.list(),
    ]);
    return {
      // A running campaign comes first (red); the three-message limit of the bar still applies.
      announcements: [
        ...campaignMessages.map((message): AnnouncementView => ({ ...message, external: false, color: "red" })),
        ...liveItems(announcements, now).map((item): AnnouncementView => ({ id: item.id, text: item.text, link: item.link, external: isExternalTarget(item.link), color: item.color })),
      ].slice(0, ANNOUNCEMENT_MAX_VISIBLE),
      mainMenu: buildMenu(entries, "main", facts),
      footerColumns: FOOTER_COLUMNS.map((id) => ({ id, links: buildMenu(entries, id, facts) })),
      legalLinks: buildMenu(entries, "footerLegal", facts),
      footer,
      popularSearches: popularSearches.map((row) => row.term),
      menuBanners: await this.bannerViews(liveItems(banners.filter((banner) => banner.placement === "menu"), now)),
    };
  }

  async home(): Promise<HomeContent> {
    const { home, clock } = this.deps;
    const now = clock.now();
    const [sections, slides, trust, banners, settings] = await Promise.all([
      home.sections.list(),
      home.slides.list(),
      home.trust.list(),
      home.banners.list(),
      this.homeSettings(),
    ]);
    return {
      sections: sections.filter((section) => section.enabled),
      slides: await this.bannerViews(liveItems(slides, now)),
      trust: trust.filter((item) => item.status === "published").map((item) => ({ id: item.id, icon: item.icon, title: item.title, text: item.text })),
      banners: await this.bannerViews(liveItems(banners.filter((banner) => banner.placement === "home"), now)),
      settings,
    };
  }

  async bannersFor(placement: BannerPlacement): Promise<BannerView[]> {
    const banners = await this.deps.home.banners.list();
    return this.bannerViews(liveItems(banners.filter((banner) => banner.placement === placement), this.deps.clock.now()));
  }

  // Signed preview of the admin (decision of 17 Dec 2026): the slide or the banner as the visitor would see it, whatever
  // its status and period. Only reached with a valid signed link; it only reads.
  async previewSlide(id: string): Promise<SlideView | null> {
    const slide = await this.deps.home.slides.find(id);
    if (!slide) return null;
    const [view] = await this.bannerViews([slide]);
    return view ?? null;
  }

  async previewBanner(id: string): Promise<{ placement: BannerPlacement; banner: BannerView } | null> {
    const banner = await this.deps.home.banners.find(id);
    if (!banner) return null;
    const [view] = await this.bannerViews([banner]);
    return view ? { placement: banner.placement, banner: view } : null;
  }

  async homeSettings(): Promise<HomeSettings> {
    const { home } = this.deps;
    const [slider, animations, partnersBlock, featured] = await Promise.all([
      home.settings("slider"),
      home.settings("animations"),
      home.settings("partnersBlock"),
      home.settings("featured"),
    ]);
    return { slider, animations, partnersBlock, featured };
  }

  private async bannerViews(items: readonly (Pick<BannerRecord, "id" | "title" | "text" | "buttonLabel" | "link" | "imageId" | "mobileImageId">)[]): Promise<BannerView[]> {
    const ids = items.flatMap((item) => [item.imageId, item.mobileImageId].filter((id): id is string => id !== null));
    const views = new Map((await this.deps.media.viewsOf(ids)).map((view) => [view.id, view]));
    return items.map((item) => ({
      id: item.id,
      title: item.title,
      text: item.text,
      buttonLabel: item.buttonLabel,
      link: item.link,
      image: item.imageId ? (views.get(item.imageId) ?? null) : null,
      mobileImage: item.mobileImageId ? (views.get(item.mobileImageId) ?? null) : null,
    }));
  }
}
