import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { storefront } from "@/composition-root";
import { SeriesVisual } from "@/modules/catalog/adapters/ui/series-visual";
import { StoreBreadcrumb } from "@/modules/catalog/adapters/ui/store-breadcrumb";
import { StoreScreen, type SearchParams } from "@/modules/catalog/adapters/ui/store-screen";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { seoMetadata } from "@/modules/seo/adapters/in/next/seo-metadata";
import { ContentShareButton } from "@/modules/social/adapters/ui/content-share-button";
import { appOrigin } from "@/shared/http/app-origin";
import { getMessages } from "@/shared/i18n/messages";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const found = await storefront.catalog.brandBySlug(slug);
  if (!found) return {};
  const { record } = found;
  return seoMetadata({
    path: `/marques/${slug}`,
    name: record.name,
    seoTitle: record.seoTitle,
    seoDescription: record.seoDescription,
    fallbackDescription: record.description,
    imageId: record.seoImageId,
    fallbackImageId: record.bannerId,
    generatedCard: { kind: "brand", key: slug },
  });
}

// Brand page (FO-03 §4): banner, logo adapted to the theme, description, series and products of the brand.
export default async function BrandPage({ params, searchParams }: { params: Params; searchParams: Promise<SearchParams> }) {
  const { slug } = await params;
  const found = await storefront.catalog.brandBySlug(slug);
  if (!found) notFound();
  const { view, series } = found;
  const text = getMessages();

  return (
    <StoreScreen
      searchParams={await searchParams}
      lock={{ kind: "brand", slug }}
      basePath={`/marques/${slug}`}
      heading={() => (
        <header className="flex flex-col gap-5">
          <StoreBreadcrumb origin={appOrigin()} crumbs={[{ label: view.name }]} />
          {view.banner ? (
            <div className="relative aspect-16-9 w-full overflow-hidden rounded-s bg-surface-2">
              <MediaImage media={view.banner} sizes="(min-width: 1320px) 1320px, 100vw" priority />
            </div>
          ) : null}
          <div className="flex flex-col items-start gap-3">
            {view.logoDark || view.logoLight ? (
              <div className="relative h-16 w-40">
                {view.logoDark ? <div className="only-dark-theme relative size-full"><MediaImage media={view.logoDark} sizes="160px" fit="contain" /></div> : null}
                {view.logoLight ? <div className="only-light-theme relative size-full"><MediaImage media={view.logoLight} sizes="160px" fit="contain" /></div> : null}
              </div>
            ) : null}
            <h1 className="font-display text-h1 uppercase leading-tight md:text-display-l">{view.name}</h1>
            {view.description ? <p className="max-w-prose text-muted">{view.description}</p> : null}
            <ContentShareButton name={view.name} target={{ contentType: "brand", contentId: view.slug, path: `/marques/${view.slug}` }} className="self-start" />
          </div>
          {series.length > 0 ? (
            <section aria-labelledby="brand-series" className="flex flex-col gap-3">
              <h2 id="brand-series" className="font-heading text-h4 font-extrabold uppercase">
                {text.brand.series}
              </h2>
              <ul className="flex gap-4 overflow-x-auto">
                {series.map((item) => (
                  <li key={item.slug} className="w-40 shrink-0">
                    <Link href={`/series/${item.slug}`} prefetch={false} className="flex flex-col gap-2">
                      <SeriesVisual visual={item.visual} background={item.background} sizes="160px" />
                      <span className="font-heading text-small font-bold uppercase">{item.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <h2 className="font-heading text-h4 font-extrabold uppercase">{text.brand.products}</h2>
        </header>
      )}
    />
  );
}
