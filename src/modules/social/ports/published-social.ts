import type { ShareSettings } from "../application/share";
import type { PublicSocialAccount } from "../application/social";

export type { PublicSocialAccount };

// Public port of the social module: icons of the footer, Contact, mobile menu and home, and the share settings.
export interface PublishedSocial {
  // Accounts shown on the site (`showOnSite` and an address), in the order of the admin.
  accounts(): Promise<PublicSocialAccount[]>;
  shareSettings(): Promise<ShareSettings>;
}
