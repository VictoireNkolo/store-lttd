import Link from "next/link";
import { campaigns, media, pricing } from "@/composition-root";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import type { ShowcaseCampaign } from "../../ports/campaign-showcase";
import { Countdown } from "./countdown";

const price = (amount: number) => formatPrice(fcfa(amount));

// Campaign page (docs/front-office/05): banner, title, introduction, countdown, then only the discounted
// products, with the price computed by ComputeDisplayPrice (the same as on the cards and in the cart).
export async function CampaignPage({ campaign, others, productHref }: { campaign: ShowcaseCampaign; others: ShowcaseCampaign[]; productHref: (slug: string) => string }) {
  const text = getMessages().commerce.sales;
  const productIds = await campaigns.showcase.discountedProductIds(campaign.id);
  const [cards, prices] = await Promise.all([campaigns.cards(productIds), pricing.display.pricesFor(productIds.map((productId) => ({ productId })))]);
  const pricesById = new Map(prices.map((item) => [item.productId, item]));
  const mediaIds = [campaign.bannerId, campaign.mobileBannerId, ...cards.map((card) => card.mainMediaId)].filter((id): id is string => id !== null);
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
          {cards.map((card) => {
            const current = pricesById.get(card.id);
            const image = card.mainMediaId ? images.get(card.mainMediaId) : undefined;
            return (
              <li key={card.id}>
                <Link href={productHref(card.slug)} className="group flex flex-col gap-2" aria-label={text.viewProduct.replace("{name}", card.name)}>
                  <div className="relative aspect-square w-full overflow-hidden rounded-s bg-surface-2">
                    {image ? <MediaImage media={image} sizes="(min-width: 1024px) 25vw, 50vw" /> : null}
                    {current?.campaign?.badgeLabel ? (
                      <span className="absolute left-2 top-2 rounded-pill bg-danger px-2 py-1 font-heading text-caption font-black text-on-danger">{current.campaign.badgeLabel}</span>
                    ) : null}
                  </div>
                  <p className="font-heading text-small font-bold group-hover:underline">{card.name}</p>
                  {current ? (
                    <p className="flex flex-wrap items-baseline gap-2">
                      <span className="font-heading font-black tabular-nums">{price(current.displayPrice)}</span>
                      {current.displayPrice < current.referencePrice ? (
                        <s className="text-caption text-muted tabular-nums">
                          <span className="sr-only">{text.referencePrice} : </span>
                          {price(current.referencePrice)}
                        </s>
                      ) : null}
                    </p>
                  ) : null}
                </Link>
              </li>
            );
          })}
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
