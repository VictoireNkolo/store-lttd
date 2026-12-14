import type { ReactNode } from "react";
import { ambassadors, campaigns, pages, partners, rewards, settings, storefront } from "@/composition-root";
import type { MediaView } from "@/modules/media/ports/media-lookup";
import { formatMonthYear } from "@/shared/kernel/month-year";
import type { HomeSectionRecord } from "../../../../application/home-content";
import { storyFromPage } from "../../../../application/home-story";
import { AmbassadorsWall } from "./ambassadors-wall";
import { PartnersStrip } from "./partners-strip";
import { SalesBanner } from "./sales-banner";
import { StorySection } from "./story-section";

// Sections of the home page whose content belongs to another module. Each slot answers with a function that draws the
// section once the page knows its Roman numeral, or `null` when the section has nothing to show: it is then hidden
// and the numbering stays continuous (FO-02.1). The title and the surtitre come from the section (admin).
export type HomeSlotContext = { section: HomeSectionRecord };
export type SlotRenderer = (numeral: string | undefined) => ReactNode;
export type HomeSlot = (context: HomeSlotContext) => Promise<SlotRenderer | null>;

const STORY_EXCERPT_LENGTH = 280;

const nothingYet: HomeSlot = async () => null;

async function viewsById(ids: (string | null | undefined)[]): Promise<Map<string, MediaView>> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  return new Map((await storefront.media.viewsOf(wanted)).map((view) => [view.id, view]));
}

// V · banner of the running campaign (highest priority) and its countdown, only during the campaign (FO-02.4).
const sales: HomeSlot = async ({ section }) => {
  const [campaign] = await campaigns.showcase.active();
  if (!campaign) return null;
  const views = await viewsById([campaign.bannerId, campaign.mobileBannerId]);
  const view = (id: string | null) => (id ? (views.get(id) ?? null) : null);
  const data = {
    name: campaign.name,
    badgeLabel: campaign.badgeLabel,
    intro: campaign.intro,
    href: "/soldes",
    endsAt: campaign.endsAt.toISOString(),
    serverNow: new Date().toISOString(),
    showCountdown: campaign.showCountdown,
    banner: view(campaign.bannerId),
    mobileBanner: view(campaign.mobileBannerId),
  };
  return function renderSales(numeral) {
    return <SalesBanner numeral={numeral} eyebrow={section.subtitle} title={section.title} campaign={data} />;
  };
};

// VII · wall of looks: the port only returns ambassadors with a valid consent who asked for the home page.
const ambassadorsWall: HomeSlot = async ({ section }) => {
  const list = await ambassadors.published.forHome();
  if (list.length === 0) return null;
  const views = await viewsById(list.map((ambassador) => ambassador.portraitId));
  const looks = list.map((ambassador) => ({
    slug: ambassador.slug,
    displayName: ambassador.nickname || ambassador.name,
    caption: ambassador.lookCaption,
    portrait: ambassador.portraitId ? (views.get(ambassador.portraitId) ?? null) : null,
  }));
  return function renderAmbassadors(numeral) {
    return <AmbassadorsWall numeral={numeral} eyebrow={section.subtitle} title={section.title} looks={looks} />;
  };
};

// VIII · "Notre histoire" (first section of the About page) and "Nos récompenses" (awards of the home page).
const story: HomeSlot = async ({ section }) => {
  const [aboutPage, awards, identity] = await Promise.all([pages.published.bySlug("a-propos"), rewards.published.forHome(), settings.reader.get("identity")]);
  const extract = aboutPage ? storyFromPage(aboutPage.blocks, STORY_EXCERPT_LENGTH) : null;
  if (!extract && awards.length === 0) return null;
  const views = await viewsById([extract?.imageId, ...awards.map((award) => award.photoId)]);
  const homeStory = extract
    ? { portrait: extract.imageId ? (views.get(extract.imageId) ?? null) : null, caption: extract.caption, excerpt: extract.excerpt, motto: identity.brandMotto, href: "/a-propos" }
    : null;
  const homeAwards = awards.map((award) => ({
    slug: award.slug,
    name: award.name,
    year: award.year,
    dateLabel: formatMonthYear(award),
    location: award.location,
    photo: award.photoId ? (views.get(award.photoId) ?? null) : null,
  }));
  return function renderStory(numeral) {
    return <StorySection numeral={numeral} eyebrow={section.subtitle} title={section.title} story={homeStory} awards={homeAwards} />;
  };
};

// X · scrolling strip of the partners of the home page; the block can be switched off in the admin (settings of the block).
const partnersStrip: HomeSlot = async ({ section }) => {
  const [block, list] = await Promise.all([storefront.content.homeSettings().then((all) => all.partnersBlock), partners.published.forHome()]);
  if (!block.enabled || list.length === 0) return null;
  const views = await viewsById(list.flatMap((partner) => [partner.logoDarkId, partner.logoLightId]));
  const strip = list.map((partner) => ({
    slug: partner.slug,
    name: partner.name,
    fallback: partner.acronym.trim() || partner.name,
    logoDark: partner.logoDarkId ? (views.get(partner.logoDarkId) ?? null) : null,
    logoLight: partner.logoLightId ? (views.get(partner.logoLightId) ?? null) : null,
    link: partner.link,
  }));
  return function renderPartners(numeral) {
    return <PartnersStrip numeral={numeral} eyebrow={section.subtitle} title={block.title || section.title} partners={strip} speedSeconds={block.speedSeconds} direction={block.direction} />;
  };
};

export const HOME_SLOTS: Record<"sales" | "ambassadors" | "story" | "social" | "partners", HomeSlot> = {
  sales,
  ambassadors: ambassadorsWall,
  story,
  // SLOT social · IX · "Suivez-nous" gallery and links (social networks lot, another branch).
  social: nothingYet,
  partners: partnersStrip,
};
