import Link from "next/link";
import { campaigns, media, storefront } from "@/composition-root";
import { ProductCard } from "@/modules/catalog/adapters/ui/product-card";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { getMessages } from "@/shared/i18n/messages";
import type { ShowcaseCampaign } from "../../ports/campaign-showcase";
import { Countdown } from "./countdown";

// Campaign page (docs/front-office/05): banner, title, introduction, countdown, then only the discounted
// products, drawn by the Store product card (same displayed price as everywhere: `pricing.display`).
export async function CampaignPage({ campaign, others }: { campaign: ShowcaseCampaign; others: ShowcaseCampaign[] }) {
  const text = getMessages().commerce.sales;
  const cards = await storefront.catalog.cardsByIds(await campaigns.showcase.discountedProductIds(campaign.id));
  const mediaIds = [campaign.bannerId, campaign.mobileBannerId].filter((id): id is string => id !== null);
  const images = new Map((await media.library.summaries(mediaIds)).map((summary) => [summary.id, summary]));
  const banner = campaign.bannerId ? images.get(campaign.bannerId) : undefined;
  const mobileBanner = (campaign.mobileBannerId ? images.get(campaign.mobileBannerId) : undefined) ?? banner;

  return (
    <article className="flex flex-col gap-6 py-6">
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
          </div>
          {campaign.showCountdown ? <Countdown endsAt={campaign.endsAt.toISOString()} serverNow={new Date().toISOString()} /> : null}
        </div>
      </header>

      {cards.length === 0 ? (
        <p className="rounded-m border border-border bg-surface p-6 text-center text-muted">{text.empty}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4" aria-label={campaign.name}>
          {cards.map((card, index) => (
            <li key={card.id}>
              <ProductCard product={card} index={index} />
            </li>
          ))}
        </ul>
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
