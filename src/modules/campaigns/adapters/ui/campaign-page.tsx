import Link from "next/link";
import { media } from "@/composition-root";
import { StoreScreen, type SearchParams, type StoreReader } from "@/modules/catalog/adapters/ui/store-screen";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { getMessages } from "@/shared/i18n/messages";
import type { ShowcaseCampaign } from "../../ports/campaign-showcase";
import { Countdown } from "./countdown";

type CampaignPageProps = {
  campaign: ShowcaseCampaign;
  others: ShowcaseCampaign[];
  // Products this campaign gives their displayed price (`showcase.discountedProductIds`).
  productIds: readonly string[];
  searchParams: SearchParams;
  basePath: string;
  // Signed preview (decision of 17 Dec 2026): the Store read priced by the preview's rules; the products are shown
  // but nothing can be clicked, so nothing can be ordered.
  preview?: { catalog: StoreReader };
};

// Campaign page (docs/front-office/05): banner, title, introduction, countdown, then only the discounted products,
// with the Store filters (decision of 17 Dec 2026): same components, same URL parameters, same server read as /store,
// restricted to the campaign's products. Prices come from the same `pricing.display` as everywhere.
export async function CampaignPage({ campaign, others, productIds, searchParams, basePath, preview }: CampaignPageProps) {
  const text = getMessages().commerce.sales;
  const storeText = getMessages().store;
  const mediaIds = [campaign.bannerId, campaign.mobileBannerId].filter((id): id is string => id !== null);
  const images = new Map((await media.library.summaries(mediaIds)).map((summary) => [summary.id, summary]));
  const banner = campaign.bannerId ? images.get(campaign.bannerId) : undefined;
  const mobileBanner = (campaign.mobileBannerId ? images.get(campaign.mobileBannerId) : undefined) ?? banner;

  const header = (summary: string | null) => (
    <header className="flex flex-col gap-4">
      {banner ? (
        <div className="relative hidden aspect-video w-full overflow-hidden rounded-s md:block">
          <MediaImage media={banner} sizes="(min-width: 1320px) 1320px, 100vw" priority />
        </div>
      ) : null}
      {mobileBanner ? (
        <div className="relative aspect-square w-full overflow-hidden rounded-s md:hidden">
          <MediaImage media={mobileBanner} sizes="100vw" priority />
        </div>
      ) : null}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="flex max-w-prose flex-col gap-2">
          {campaign.badgeLabel ? <span className="self-start rounded-pill bg-danger px-3 py-1 font-heading text-small font-black text-on-danger">{campaign.badgeLabel}</span> : null}
          <h1 className="font-display text-h1 uppercase leading-tight">{campaign.name}</h1>
          {campaign.intro ? <p className="whitespace-pre-line text-muted">{campaign.intro}</p> : null}
          {summary ? (
            <p className="text-muted" role="status">
              {summary}
            </p>
          ) : null}
        </div>
        {campaign.showCountdown ? <Countdown endsAt={campaign.endsAt.toISOString()} serverNow={new Date().toISOString()} /> : null}
      </div>
    </header>
  );

  return (
    // The Store view brings its own vertical padding.
    <article className="flex flex-col gap-6 pb-6">
      {productIds.length === 0 ? (
        <div className="flex flex-col gap-6 pt-6">
          {header(null)}
          <p className="rounded-m border border-border bg-surface p-6 text-center text-muted">{text.empty}</p>
        </div>
      ) : (
        <div inert={preview ? true : undefined} data-testid={preview ? "preview-products" : undefined}>
          <StoreScreen
            searchParams={searchParams}
            lock={null}
            restriction={{ productIds }}
            catalog={preview?.catalog}
            basePath={basePath}
            heading={({ listing }) => header(storeText.results.replace("{count}", String(listing.total)))}
          />
        </div>
      )}

      {others.length > 0 ? (
        <nav aria-label={text.otherCampaigns} className="flex flex-col gap-2">
          <h2 className="font-heading font-bold uppercase">{text.otherCampaigns}</h2>
          <ul className="flex flex-wrap gap-3">
            {others.map((other) => (
              <li key={other.id}>
                <Link href={`/soldes/${other.slug}`} className="inline-flex min-h-11 items-center underline">
                  {other.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </article>
  );
}
