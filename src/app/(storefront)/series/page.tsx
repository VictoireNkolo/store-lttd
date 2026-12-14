import type { Metadata } from "next";
import Link from "next/link";
import { storefront } from "@/composition-root";
import { StoreBreadcrumb } from "@/modules/catalog/adapters/ui/store-breadcrumb";
import { SeriesVisual } from "@/modules/catalog/adapters/ui/series-visual";
import { seoMetadata } from "@/modules/seo/adapters/in/next/seo-metadata";
import { appOrigin } from "@/shared/http/app-origin";
import { getMessages } from "@/shared/i18n/messages";

export async function generateMetadata(): Promise<Metadata> {
  return seoMetadata({ path: "/series", name: getMessages().series.title, fallbackDescription: getMessages().series.intro });
}

export default async function SeriesListPage() {
  const text = getMessages().series;
  const series = await storefront.catalog.seriesCards();

  return (
    <div className="flex flex-col gap-6 py-6">
      <StoreBreadcrumb origin={appOrigin()} crumbs={[{ label: text.title }]} />
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-h1 uppercase leading-tight md:text-display-l">{text.title}</h1>
        <p className="max-w-prose text-muted">{text.intro}</p>
      </header>
      {series.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {series.map((item) => (
            <li key={item.slug}>
              <Link href={`/series/${item.slug}`} prefetch={false} className="flex h-full flex-col overflow-hidden rounded-s border border-border bg-surface">
                <SeriesVisual visual={item.visual} background={item.background} sizes="(min-width: 1024px) 33vw, 100vw" />
                <span className="flex flex-col gap-1 p-4">
                  <span className="font-display text-h3 uppercase">{item.name}</span>
                  {item.description ? <span className="text-small text-muted">{item.description}</span> : null}
                  <span className="text-small text-muted">{text.productCount.replace("{count}", String(item.productCount))}</span>
                  <span className="mt-1 font-heading text-small font-bold uppercase">{text.see}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">{text.empty}</p>
      )}
    </div>
  );
}
