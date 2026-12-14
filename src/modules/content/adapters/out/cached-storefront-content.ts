import { unstable_cache } from "next/cache";
import type { BannerPlacement, HomeSettings } from "../../application/home-content";
import type { BannerView, HomeContent, ShellContent, StorefrontContent } from "../../application/storefront-content";

export const POPULAR_SEARCHES_CACHE_TAG = "popular-searches";
const REVALIDATE_SECONDS = 60;
// "campaigns": the "Soldes" menu entry and the campaign messages of the bar follow every campaign write (tag of the campaigns module).
const TAGS = ["menus", "home", "settings", "media", "categories", "series", "campaigns", POPULAR_SEARCHES_CACHE_TAG];

// The shell and the home page are read on almost every request: cached, invalidated by the admin actions
// (tags) and refreshed every minute so that a scheduled announcement or slide appears on time.
export class CachedStorefrontContent {
  readonly shell: () => Promise<ShellContent>;
  readonly home: () => Promise<HomeContent>;
  readonly homeSettings: () => Promise<HomeSettings>;
  readonly bannersFor: (placement: BannerPlacement) => Promise<BannerView[]>;

  constructor(content: StorefrontContent) {
    const options = { tags: TAGS, revalidate: REVALIDATE_SECONDS };
    this.shell = unstable_cache(() => content.shell(), ["storefront-shell"], options);
    this.home = unstable_cache(() => content.home(), ["storefront-home"], options);
    this.homeSettings = unstable_cache(() => content.homeSettings(), ["storefront-home-settings"], options);
    this.bannersFor = unstable_cache((placement: BannerPlacement) => content.bannersFor(placement), ["storefront-banners"], options);
  }
}
