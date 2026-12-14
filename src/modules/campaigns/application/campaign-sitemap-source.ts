import type { SitemapEntry, SitemapSource } from "@/modules/seo/ports/sitemap-source";
import type { CampaignShowcase } from "../ports/campaign-showcase";

// Campaigns served now: out of period the pages answer 404, so they have no place in the sitemap.
export class CampaignSitemapSource implements SitemapSource {
  constructor(private readonly showcase: CampaignShowcase) {}

  async entries(): Promise<SitemapEntry[]> {
    const active = await this.showcase.active();
    if (active.length === 0) return [];
    return [{ path: "/soldes", lastModified: null }, ...active.map((campaign) => ({ path: `/soldes/${campaign.slug}`, lastModified: null }))];
  }
}
