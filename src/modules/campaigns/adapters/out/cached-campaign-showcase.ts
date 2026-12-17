import { unstable_cache } from "next/cache";
import { CAMPAIGNS_CACHE_TAG, type CampaignShowcase, type ShowcaseCampaign } from "../../ports/campaign-showcase";

// A campaign starts or ends on its own: a short cache, also invalidated by every campaign write (tag).
const REVALIDATE_SECONDS = 60;

type Stored = Omit<ShowcaseCampaign, "startsAt" | "endsAt"> & { startsAt: string; endsAt: string };

const store = (campaign: ShowcaseCampaign): Stored => ({ ...campaign, startsAt: campaign.startsAt.toISOString(), endsAt: campaign.endsAt.toISOString() });
const restore = (campaign: Stored): ShowcaseCampaign => ({ ...campaign, startsAt: new Date(campaign.startsAt), endsAt: new Date(campaign.endsAt) });

// The campaign looked up by slug for the metadata and the share card of public pages (reached by any visitor and
// crawler) is cached; the other reads stay live. The cache stores JSON: dates are restored here.
export class CachedCampaignShowcase implements CampaignShowcase {
  private readonly cachedBySlug: (slug: string) => Promise<Stored | null>;

  constructor(private readonly source: CampaignShowcase) {
    this.cachedBySlug = unstable_cache(async (slug: string) => {
      const campaign = await source.activeBySlug(slug);
      return campaign ? store(campaign) : null;
    }, ["campaign-active-by-slug"], { tags: [CAMPAIGNS_CACHE_TAG], revalidate: REVALIDATE_SECONDS });
  }

  async activeBySlug(slug: string): Promise<ShowcaseCampaign | null> {
    const cached = await this.cachedBySlug(slug);
    return cached ? restore(cached) : null;
  }

  active = () => this.source.active();
  activeAndUpcoming = () => this.source.activeAndUpcoming();
  discountedProductIds = (campaignId: string) => this.source.discountedProductIds(campaignId);
  secondsUntilNextChange = (maxSeconds: number) => this.source.secondsUntilNextChange(maxSeconds);
}
