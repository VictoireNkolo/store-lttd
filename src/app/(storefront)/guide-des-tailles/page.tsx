import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pages, storefront } from "@/composition-root";
import { SizeGuideContent } from "@/modules/catalog/adapters/ui/size-guide-content";
import { loadImages, pageMetadata } from "@/modules/content/adapters/in/next/page-view";
import { PageHeader } from "@/modules/content/adapters/ui/page-header";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await pages.published.bySlug("guide-des-tailles");
  return page ? pageMetadata(page, "/guide-des-tailles") : {};
}

// Guide des tailles (FO-07 §8): one measurements table per size chart, the same as in the product modal.
export default async function SizeGuidePage() {
  const [page, guides] = await Promise.all([pages.published.bySlug("guide-des-tailles"), storefront.catalog.sizeGuides()]);
  if (!page) notFound();
  const text = getMessages().contentPages.storefront.sizeGuide;
  const images = await loadImages([page.bannerId]);
  const chip = "inline-flex min-h-11 items-center rounded-pill border border-border px-4 font-heading text-small font-bold hover:border-primary";

  return (
    <div className="pb-7">
      <PageHeader eyebrow={text.eyebrow} title={page.title} lead={page.lead} banner={page.bannerId ? (images[page.bannerId] ?? null) : null} />
      {guides.length > 1 ? (
        <nav aria-label={text.tabsLabel} className="flex flex-wrap gap-2 pb-5">
          {guides.map((chart) => (
            <a key={chart.slug} href={`#${chart.slug}`} className={chip}>
              {chart.name}
            </a>
          ))}
        </nav>
      ) : null}
      {guides.map((chart) => (
        <section key={chart.slug} id={chart.slug} aria-labelledby={`${chart.slug}-title`} className="flex scroll-mt-7 flex-col gap-3 pb-6">
          <h2 id={`${chart.slug}-title`} className="font-display text-h2 uppercase leading-tight">
            {chart.name}
          </h2>
          <SizeGuideContent guide={chart.guide} html={chart.textHtml} caption={chart.name} />
        </section>
      ))}
      <Link href="/store" className={buttonClasses("primary", "md", "self-start")}>
        {text.backToStore}
      </Link>
    </div>
  );
}
