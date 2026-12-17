import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { storefront } from "@/composition-root";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { StoreBreadcrumb } from "@/modules/catalog/adapters/ui/store-breadcrumb";
import { StoreScreen, type SearchParams } from "@/modules/catalog/adapters/ui/store-screen";
import { seoMetadata } from "@/modules/seo/adapters/in/next/seo-metadata";
import { getMessages } from "@/shared/i18n/messages";
import { appOrigin } from "@/shared/http/app-origin";

type Params = Promise<{ type: string; category: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { type, category } = await params;
  const found = await storefront.catalog.categoryBySlugs(type, category);
  if (!found) return {};
  const { record } = found;
  return seoMetadata({
    path: `/store/${type}/${category}`,
    name: record.name,
    seoTitle: record.seoTitle,
    seoDescription: record.seoDescription,
    fallbackDescription: record.description,
    imageId: record.seoImageId,
    fallbackImageId: record.bannerId ?? record.imageId,
    generatedCard: { kind: "category", key: `${type}/${category}` },
  });
}

export default async function CategoryPage({ params, searchParams }: { params: Params; searchParams: Promise<SearchParams> }) {
  const { type, category } = await params;
  const found = await storefront.catalog.categoryBySlugs(type, category);
  if (!found) notFound();
  const { record, banner } = found;
  const text = getMessages().store;

  return (
    <StoreScreen
      searchParams={await searchParams}
      lock={{ kind: "category", typeSlug: type, slug: category }}
      basePath={`/store/${type}/${category}`}
      heading={({ listing }) => (
        <header className="flex flex-col gap-4">
          <StoreBreadcrumb origin={appOrigin()} crumbs={[{ label: text.title, href: "/store" }, { label: record.name }]} />
          {banner ? (
            <div className="relative aspect-16-9 w-full overflow-hidden rounded-s bg-surface-2">
              <MediaImage media={banner} sizes="(min-width: 1320px) 1320px, 100vw" priority />
            </div>
          ) : null}
          <h1 className="font-display text-h1 uppercase leading-tight md:text-display-l">{record.name}</h1>
          {record.description ? <p className="max-w-prose text-muted">{record.description}</p> : null}
          <p className="text-muted" role="status">
            {text.results.replace("{count}", String(listing.total))}
          </p>
        </header>
      )}
    />
  );
}
