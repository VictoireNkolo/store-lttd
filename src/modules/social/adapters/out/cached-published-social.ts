import { unstable_cache } from "next/cache";
import type { ShareSettings } from "../../application/share";
import type { PublicSocialAccount } from "../../application/social";
import type { PublishedSocial } from "../../ports/published-social";

export const SOCIAL_CACHE_TAG = "social";
const REVALIDATE_SECONDS = 300;

// Read on every storefront page (footer, share buttons): cached, invalidated by the admin actions (tag).
export class CachedPublishedSocial implements PublishedSocial {
  readonly accounts: () => Promise<PublicSocialAccount[]>;
  readonly shareSettings: () => Promise<ShareSettings>;

  constructor(source: PublishedSocial) {
    const options = { tags: [SOCIAL_CACHE_TAG], revalidate: REVALIDATE_SECONDS };
    this.accounts = unstable_cache(() => source.accounts(), ["social-accounts"], options);
    this.shareSettings = unstable_cache(() => source.shareSettings(), ["social-share-settings"], options);
  }
}
