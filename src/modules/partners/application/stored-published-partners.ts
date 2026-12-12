import type { Clock } from "@/shared/kernel/clock";
import type { PartnerRepository, PartnerListItem } from "../ports/partner-repository";
import type { PublishedPartners } from "../ports/published-partners";
import { isActiveAt, type PublicPartner } from "./partner";

function toPublic(partner: PartnerListItem): PublicPartner {
  return {
    slug: partner.slug,
    name: partner.name,
    acronym: partner.acronym,
    category: { slug: partner.categorySlug, name: partner.categoryName },
    role: partner.role,
    description: partner.description,
    logoDarkId: partner.logoDarkId,
    logoLightId: partner.logoLightId,
    link: partner.link,
    openInNewTab: partner.openInNewTab,
  };
}

// The date rules live here, in one place, whatever the database: nothing outside the dates is ever returned.
export class StoredPublishedPartners implements PublishedPartners {
  constructor(
    private readonly partners: PartnerRepository,
    private readonly clock: Clock,
  ) {}

  async forPage(options: { typeSlug?: string } = {}): Promise<PublicPartner[]> {
    const visible = await this.visible((partner) => partner.showOnPage);
    return visible.filter((partner) => !options.typeSlug || partner.categorySlug === options.typeSlug).map(toPublic);
  }

  async forHome(): Promise<PublicPartner[]> {
    return (await this.visible((partner) => partner.showOnHome)).map(toPublic);
  }

  async typesOnPage(): Promise<{ slug: string; name: string }[]> {
    const types = new Map<string, string>();
    for (const partner of await this.visible((candidate) => candidate.showOnPage)) types.set(partner.categorySlug, partner.categoryName);
    return [...types].map(([slug, name]) => ({ slug, name }));
  }

  async hasPagePartners(): Promise<boolean> {
    return (await this.visible((partner) => partner.showOnPage)).length > 0;
  }

  private async visible(on: (partner: PartnerListItem) => boolean): Promise<PartnerListItem[]> {
    const now = this.clock.now();
    return (await this.partners.list({})).filter((partner) => on(partner) && isActiveAt(partner, now));
  }
}
