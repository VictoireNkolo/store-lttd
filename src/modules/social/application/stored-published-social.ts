import type { PublishedSocial } from "../ports/published-social";
import type { ShareSettingsRepository, SocialAccountRepository } from "../ports/social-repositories";
import type { ShareSettings } from "./share";
import type { PublicSocialAccount } from "./social";

export class StoredPublishedSocial implements PublishedSocial {
  constructor(
    private readonly accounts_: SocialAccountRepository,
    private readonly settings: ShareSettingsRepository,
  ) {}

  async accounts(): Promise<PublicSocialAccount[]> {
    const all = await this.accounts_.all();
    return all.filter((account) => account.showOnSite && account.url !== "").map(({ network, name, url }) => ({ network, name, url }));
  }

  shareSettings(): Promise<ShareSettings> {
    return this.settings.get();
  }
}
