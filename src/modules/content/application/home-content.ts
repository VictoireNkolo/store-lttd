// Home page content (docs/front-office/02, docs/back-office/06 §2-3). Pure rules: no I/O.

export const HOME_SECTION_KEYS = [
  "hero",
  "trust",
  "audiences",
  "categories",
  "selection",
  "sales",
  "series",
  "brands",
  "ambassadors",
  "story",
  "social",
  "partners",
] as const;
export type HomeSectionKey = (typeof HOME_SECTION_KEYS)[number];

// Sections that carry no Roman numeral (docs/front-office/02): the reassurance strip and the brands logos.
const UNNUMBERED: readonly HomeSectionKey[] = ["trust", "brands"];

export type PublicationState = "draft" | "published" | "hidden" | "archived";

export type HomeSectionRecord = { key: HomeSectionKey; title: string; subtitle: string; enabled: boolean; position: number };
export type HomeSectionInput = Pick<HomeSectionRecord, "title" | "subtitle" | "enabled">;

type Period = { startsAt: Date | null; endsAt: Date | null; status: PublicationState };

export type HeroSlideRecord = Period & {
  id: string;
  imageId: string | null;
  mobileImageId: string | null;
  title: string;
  text: string;
  buttonLabel: string;
  link: string;
  position: number;
};
export type HeroSlideInput = Omit<HeroSlideRecord, "id" | "position">;

export const ANNOUNCEMENT_COLORS = ["standard", "red", "yellow", "green"] as const;
export type AnnouncementColor = (typeof ANNOUNCEMENT_COLORS)[number];
export const ANNOUNCEMENT_MAX_LENGTH = 110;
export const ANNOUNCEMENT_MAX_VISIBLE = 3;

export type AnnouncementRecord = Period & { id: string; text: string; link: string; color: AnnouncementColor; position: number };
export type AnnouncementInput = Omit<AnnouncementRecord, "id" | "position">;

export const BANNER_PLACEMENTS = ["home", "store", "category", "sales", "menu"] as const;
export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];

export type BannerRecord = Period & {
  id: string;
  placement: BannerPlacement;
  name: string;
  imageId: string | null;
  mobileImageId: string | null;
  title: string;
  text: string;
  buttonLabel: string;
  link: string;
  position: number;
};
export type BannerInput = Omit<BannerRecord, "id" | "position">;

export type TrustItemRecord = { id: string; icon: string; title: string; text: string; position: number; status: PublicationState };
export type TrustItemInput = Omit<TrustItemRecord, "id" | "position">;

// Lucide icons offered for the reassurance blocks.
export const TRUST_ICONS = ["message-circle", "truck", "store", "shield-check", "package", "credit-card", "heart", "star", "map-pin", "clock"] as const;

export function isLive(item: Period, now: Date): boolean {
  if (item.status !== "published") return false;
  if (item.startsAt && now < item.startsAt) return false;
  if (item.endsAt && now > item.endsAt) return false;
  return true;
}

export function liveItems<T extends Period & { position: number }>(items: readonly T[], now: Date): T[] {
  return items.filter((item) => isLive(item, now)).sort((a, b) => a.position - b.position);
}

const ROMAN: [number, string][] = [
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

export function romanNumeral(value: number): string {
  let rest = value;
  let result = "";
  for (const [amount, symbol] of ROMAN) {
    while (rest >= amount) {
      result += symbol;
      rest -= amount;
    }
  }
  return result;
}

// Numerals follow the order of the sections actually shown, so the sequence stays continuous (FO-02.1).
export function numberSections(shownKeys: readonly HomeSectionKey[]): Map<HomeSectionKey, string> {
  const numerals = new Map<HomeSectionKey, string>();
  let counter = 0;
  for (const key of shownKeys) {
    if (UNNUMBERED.includes(key)) continue;
    counter += 1;
    numerals.set(key, romanNumeral(counter));
  }
  return numerals;
}

// --- Home settings (one stored record per group) ---------------------------------------------------

export const SLIDER_TYPES = ["blur", "fade", "none"] as const;
export const DIRECTIONS = ["rightToLeft", "leftToRight"] as const;
export const INTRO_FREQUENCIES = ["everyLoad", "oncePerSession"] as const;
export const BEST_SELLER_MODES = ["manual", "automatic"] as const;

export type SliderSettings = {
  durationSeconds: number;
  transitionSeconds: number;
  type: (typeof SLIDER_TYPES)[number];
  direction: (typeof DIRECTIONS)[number];
  autoplay: boolean;
  pauseOnHover: boolean;
};

export type AnimationSettings = {
  introLogo: boolean;
  wave: boolean;
  titleZoom: boolean;
  photoHover: boolean;
  coinDrop: boolean;
  goldPrize: boolean;
  storeArrow: boolean;
  introLogoMediaId: string | null;
  introFrequency: (typeof INTRO_FREQUENCIES)[number];
  direction: (typeof DIRECTIONS)[number];
};

export type PartnersBlockSettings = { enabled: boolean; title: string; speedSeconds: number; direction: (typeof DIRECTIONS)[number] };

export type FeaturedSettings = {
  newDays: number;
  itemCount: number;
  bestSellerMode: (typeof BEST_SELLER_MODES)[number];
  bestSellerDays: number;
};

export type HomeSettings = {
  slider: SliderSettings;
  animations: AnimationSettings;
  partnersBlock: PartnersBlockSettings;
  featured: FeaturedSettings;
};
export type HomeSettingsGroup = keyof HomeSettings;
export const HOME_SETTINGS_GROUPS: readonly HomeSettingsGroup[] = ["slider", "animations", "partnersBlock", "featured"];

// Starting values of docs/commun/07 §2 and maquette/data/contenus.json (accueil.*).
export const DEFAULT_HOME_SETTINGS: HomeSettings = {
  slider: { durationSeconds: 5, transitionSeconds: 2.2, type: "blur", direction: "rightToLeft", autoplay: true, pauseOnHover: true },
  animations: {
    introLogo: true,
    wave: true,
    titleZoom: true,
    photoHover: true,
    coinDrop: true,
    goldPrize: true,
    storeArrow: true,
    introLogoMediaId: null,
    introFrequency: "everyLoad",
    direction: "rightToLeft",
  },
  partnersBlock: { enabled: true, title: "Ils nous font confiance", speedSeconds: 38, direction: "rightToLeft" },
  featured: { newDays: 30, itemCount: 4, bestSellerMode: "manual", bestSellerDays: 90 },
};

export const MIN_FEATURED_ITEMS = 2;

export function mergeHomeSettings<G extends HomeSettingsGroup>(group: G, stored: unknown): HomeSettings[G] {
  const values = typeof stored === "object" && stored !== null ? (stored as Partial<HomeSettings[G]>) : {};
  return { ...DEFAULT_HOME_SETTINGS[group], ...values };
}

// The animations that are on, as a space-separated list for the `data-anim` attribute read by the stylesheet.
// The global switch of the appearance settings turns every effect off.
export function enabledAnimationNames(settings: AnimationSettings, globalSwitch: boolean): string[] {
  if (!globalSwitch) return [];
  const flags: [string, boolean][] = [
    ["wave", settings.wave],
    ["zoom", settings.titleZoom],
    ["hover", settings.photoHover],
    ["coin", settings.coinDrop],
    ["gold", settings.goldPrize],
    ["arrow", settings.storeArrow],
  ];
  return flags.filter(([, on]) => on).map(([name]) => name);
}
