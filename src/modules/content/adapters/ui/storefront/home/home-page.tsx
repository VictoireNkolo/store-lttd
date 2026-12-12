import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { settings, storefront } from "@/composition-root";
import type { SelectionKey } from "@/modules/catalog/ports/storefront-views";
import { getMessages } from "@/shared/i18n/messages";
import { numberSections, type HomeSectionKey, type HomeSectionRecord } from "../../../../application/home-content";
import { BrandsSection, SeriesSection } from "./series-section";
import { CategoryTiles } from "./category-tiles";
import { HeroSlider } from "./hero-slider";
import { HOME_SLOTS, type SlotRenderer } from "./home-slots";
import { INTRO_COOKIE, IntroOverlay } from "./intro-overlay";
import { SelectionTabs } from "./selection-tabs";
import { TrustStrip } from "./trust-strip";

const SELECTION_KEYS: SelectionKey[] = ["new", "best-sellers", "staff-picks"];

type Resolved = { key: HomeSectionKey; render: SlotRenderer };

// The home page (FO-02): the sections the team enabled, in the order they set. A section without content is left
// out, and the Roman numerals follow the sections actually shown.
export async function HomePage() {
  const messages = getMessages();
  const [home, appearance, identity] = await Promise.all([storefront.content.home(), settings.reader.get("appearance"), settings.reader.get("identity")]);
  const { sections, settings: homeSettings } = home;
  const wants = (key: HomeSectionKey) => sections.some((section) => section.key === key);

  const [tiles, series, brands, selections] = await Promise.all([
    wants("audiences") || wants("categories") ? storefront.catalog.homeCategoryTiles() : { audiences: [], categories: [] },
    wants("series") ? storefront.catalog.seriesCards() : [],
    wants("brands") ? storefront.catalog.brandsForHome() : [],
    wants("selection") ? Promise.all(SELECTION_KEYS.map(async (key) => ({ key, products: await storefront.catalog.selection(key) }))) : [],
  ]);
  const filledTabs = selections.filter((tab) => tab.products.length > 0);
  const seriesWithProducts = series.filter((item) => item.productCount > 0);

  const resolved: Resolved[] = [];
  for (const section of sections) {
    const render = await resolve(section);
    if (render) resolved.push({ key: section.key, render });
  }

  async function resolve(section: HomeSectionRecord): Promise<SlotRenderer | null> {
    const heading = { eyebrow: section.subtitle, title: section.title };
    switch (section.key) {
      case "hero":
        return home.slides.length > 0
          ? () => <HeroSlider slides={home.slides} settings={homeSettings.slider} motto={identity.brandMotto} eyebrow={section.subtitle} />
          : null;
      case "trust":
        return home.trust.length > 0 ? () => <TrustStrip items={home.trust} /> : null;
      case "audiences":
        return tiles.audiences.length > 0 ? (numeral) => <CategoryTiles numeral={numeral} {...heading} tiles={tiles.audiences} large /> : null;
      case "categories":
        return tiles.categories.length > 0 ? (numeral) => <CategoryTiles numeral={numeral} {...heading} tiles={tiles.categories} /> : null;
      case "selection":
        return filledTabs.length > 0 ? (numeral) => <SelectionTabs numeral={numeral} {...heading} tabs={filledTabs} /> : null;
      case "series":
        return seriesWithProducts.length > 0 ? (numeral) => <SeriesSection numeral={numeral} {...heading} series={seriesWithProducts} /> : null;
      case "brands":
        return brands.length > 0 ? () => <BrandsSection {...heading} brands={brands} /> : null;
      case "sales":
      case "ambassadors":
      case "story":
      case "social":
      case "partners":
        return HOME_SLOTS[section.key]({ section });
    }
  }

  const numerals = numberSections(resolved.map((item) => item.key));
  const showIntro = await shouldPlayIntro(homeSettings.animations.introLogo && appearance.animationsEnabled, homeSettings.animations.introFrequency);
  const introLogo = showIntro && homeSettings.animations.introLogoMediaId ? ((await storefront.media.viewsOf([homeSettings.animations.introLogoMediaId]))[0] ?? null) : null;

  return (
    <div aria-label={messages.homePage.regionLabel}>
      {showIntro ? <IntroOverlay logo={introLogo} /> : null}
      {resolved.map((item): ReactNode => (
        <div key={item.key} data-section={item.key}>
          {item.render(numerals.get(item.key))}
        </div>
      ))}
    </div>
  );
}

async function shouldPlayIntro(enabled: boolean, frequency: "everyLoad" | "oncePerSession"): Promise<boolean> {
  if (!enabled) return false;
  if (frequency === "everyLoad") return true;
  return (await cookies()).get(INTRO_COOKIE)?.value !== "1";
}
