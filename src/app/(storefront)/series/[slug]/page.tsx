import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { storefront } from "@/composition-root";
import { SeriesVisual } from "@/modules/catalog/adapters/ui/series-visual";
import { StoreBreadcrumb } from "@/modules/catalog/adapters/ui/store-breadcrumb";
import { StoreScreen, type SearchParams } from "@/modules/catalog/adapters/ui/store-screen";
import { seoMetadata } from "@/modules/seo/adapters/in/next/seo-metadata";
import { ContentShareButton } from "@/modules/social/adapters/ui/content-share-button";
import { appOrigin } from "@/shared/http/app-origin";
import { getMessages } from "@/shared/i18n/messages";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const found = await storefront.catalog.seriesBySlug(slug);
  if (!found) return {};
  const { record } = found;
  return seoMetadata({
    path: `/series/${slug}`,
    name: record.name,
    seoTitle: record.seoTitle,
    seoDescription: record.seoDescription,
    fallbackDescription: record.description,
    imageId: record.seoImageId,
    fallbackImageId: record.visualId,
    generatedCard: { kind: "series", key: slug },
  });
}

export default async function SeriesPage({ params, searchParams }: { params: Params; searchParams: Promise<SearchParams> }) {
  const { slug } = await params;
  const found = await storefront.catalog.seriesBySlug(slug);
  if (!found) notFound();
  const { record, card } = found;
  const text = getMessages().series;

  return (
    <StoreScreen
      searchParams={await searchParams}
      lock={{ kind: "series", slug }}
      basePath={`/series/${slug}`}
      heading={() => (
        <header className="flex flex-col gap-4">
          <StoreBreadcrumb origin={appOrigin()} crumbs={[{ label: text.title, href: "/series" }, { label: record.name }]} />
          <div className="grid items-center gap-5 md:grid-cols-3">
            <div className="max-w-xs md:col-span-1">
              <SeriesVisual visual={card.visual} background={card.background} sizes="(min-width: 768px) 25vw, 60vw" floating priority />
            </div>
            <div className="flex flex-col gap-3 md:col-span-2">
              <h1 className="font-display text-h1 uppercase leading-tight md:text-display-l">{record.name}</h1>
              {record.description ? <p className="max-w-prose text-muted">{record.description}</p> : null}
              <ContentShareButton name={record.name} target={{ contentType: "series", contentId: record.slug, path: `/series/${record.slug}` }} className="self-start" />
              <p className="text-small text-muted">
                <Link href={`/marques/${record.brand.slug}`} className="underline">
                  {text.brand.replace("{name}", record.brand.name)}
                </Link>
                {" · "}
                {text.productCount.replace("{count}", String(card.productCount))}
              </p>
            </div>
          </div>
        </header>
      )}
    />
  );
}
