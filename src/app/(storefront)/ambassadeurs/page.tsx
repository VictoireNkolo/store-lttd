import type { Metadata } from "next";
import Link from "next/link";
import { ambassadors, pages, pricing } from "@/composition-root";
import { socialUrl, type PublicAmbassador } from "@/modules/ambassadors/application/ambassador";
import { ProductReferenceCards } from "@/modules/catalog/adapters/ui/product-reference-cards";
import { loadImages, pageMetadata } from "@/modules/content/adapters/in/next/page-view";
import { PageHeader } from "@/modules/content/adapters/ui/page-header";
import { VideoFacade } from "@/modules/content/adapters/ui/video-facade";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { MediaLightbox } from "@/modules/media/adapters/ui/media-lightbox";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { OpenOnHash } from "@/shared/ui/open-on-hash";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await pages.published.bySlug("ambassadeurs");
  return page ? pageMetadata(page, "/ambassadeurs") : {};
}

function SocialLinks({ ambassador }: { ambassador: PublicAmbassador }) {
  const text = getMessages().contentPages.storefront.ambassadors;
  const links = [
    { label: text.instagram, href: socialUrl("instagram", ambassador.instagram) },
    { label: text.tiktok, href: socialUrl("tiktok", ambassador.tiktok) },
    ...ambassador.otherLinks.map((href) => ({ label: new URL(href).hostname.replace(/^www\./, ""), href })),
  ].filter((link): link is { label: string; href: string } => Boolean(link.href));
  if (links.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-3">
      {links.map((link) => (
        <li key={link.href}>
          <a href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-2">
            {link.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

// Brand Ambassadors (docs/front-office/07 §3). The consent rule is applied by the port: no expired profile reaches this page.
export default async function AmbassadorsPage() {
  const page = await pages.published.bySlug("ambassadeurs");
  const list = await ambassadors.published.list();
  const text = getMessages().contentPages.storefront.ambassadors;

  const productIds = [...new Set(list.flatMap((ambassador) => ambassador.productIds))];
  const products = await ambassadors.products.byIds(productIds);
  const prices = Object.fromEntries((await pricing.display.pricesFor(productIds.map((productId) => ({ productId })))).map((price) => [price.productId, price.displayPrice]));
  const images = await loadImages([
    page?.bannerId,
    ...list.flatMap((ambassador) => [ambassador.portraitId, ...ambassador.galleryIds]),
    ...products.map((product) => product.imageId),
  ]);

  return (
    <div>
      <OpenOnHash />
      <PageHeader eyebrow={text.eyebrow} title={page?.title ?? text.eyebrow} lead={page?.lead} banner={page?.bannerId ? (images[page.bannerId] ?? null) : null} share={{ contentType: "ambassador", contentId: "ambassadeurs", path: "/ambassadeurs" }} />
      <ul className="grid gap-4 pb-6 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((ambassador) => {
          const portrait = ambassador.portraitId ? images[ambassador.portraitId] : undefined;
          const display = ambassador.nickname || ambassador.name;
          const gallery = ambassador.galleryIds.flatMap((id) => (images[id] ? [images[id]] : []));
          const worn = products.filter((product) => ambassador.productIds.includes(product.id));
          return (
            <li key={ambassador.slug}>
              <details id={ambassador.slug} className="scroll-mt-8 rounded-m border border-border bg-surface target:border-primary">
                <summary aria-label={text.profile.replace("{name}", display)} className="flex cursor-pointer flex-col gap-3 p-3">
                  <span className="relative block aspect-square w-full overflow-hidden rounded-m bg-surface-2">
                    {portrait ? <MediaImage media={portrait} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw" /> : null}
                  </span>
                  <span className="font-heading text-body-l font-bold">{display}</span>
                  {ambassador.profile ? <span className="text-small text-muted">{ambassador.profile}</span> : null}
                  {ambassador.bio ? <span className="text-small">{ambassador.bio}</span> : null}
                </summary>
                <div className="flex flex-col gap-5 border-t border-border p-4">
                  <SocialLinks ambassador={ambassador} />
                  {gallery.length > 0 ? <MediaLightbox images={gallery} label={text.gallery.replace("{name}", display)} /> : null}
                  {ambassador.videos.length > 0 ? (
                    <div className="flex flex-col gap-3">
                      <h2 className="font-heading text-h4 font-extrabold">{text.videos}</h2>
                      {ambassador.videos.map((video) => (
                        <VideoFacade key={video.url} url={video.url} caption={video.caption} />
                      ))}
                    </div>
                  ) : null}
                  {worn.length > 0 ? (
                    <div className="flex flex-col gap-3">
                      <h2 className="font-heading text-h4 font-extrabold">{text.wornProducts}</h2>
                      <ProductReferenceCards products={worn} images={images} prices={prices} label={text.wornProducts} />
                    </div>
                  ) : null}
                  {ambassador.campaigns.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      <h2 className="font-heading text-h4 font-extrabold">{text.campaigns}</h2>
                      <ul className="flex flex-col gap-2">
                        {ambassador.campaigns.map((campaign, index) => (
                          <li key={index} className="rounded-m border border-border p-3">
                            <p className="font-semibold">{campaign.title}</p>
                            {campaign.period ? <p className="text-caption text-muted">{campaign.period}</p> : null}
                            {campaign.text ? <p className="text-small text-muted">{campaign.text}</p> : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              </details>
            </li>
          );
        })}
      </ul>

      <section id="devenir" className="my-6 flex flex-col items-start gap-3 rounded-m border border-border bg-surface p-6">
        <h2 className="font-display text-h3 uppercase leading-tight">{text.becomeTitle}</h2>
        <p className="max-w-prose text-muted">{text.becomeText}</p>
        <Link href="/contact?objet=Devenir%20ambassadeur&origine=ambassadeurs" className={buttonClasses("primary")}>
          {text.becomeButton}
        </Link>
      </section>
    </div>
  );
}
