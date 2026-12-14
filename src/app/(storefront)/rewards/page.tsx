import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pages, pricing, rewards } from "@/composition-root";
import { ProductReferenceCards } from "@/modules/catalog/adapters/ui/product-reference-cards";
import { loadImages, pageMetadata } from "@/modules/content/adapters/in/next/page-view";
import { PageHeader } from "@/modules/content/adapters/ui/page-header";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { MediaLightbox } from "@/modules/media/adapters/ui/media-lightbox";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { RichText } from "@/shared/ui/rich-text";
import type { PublicAward } from "@/modules/rewards/application/award";
import { getMessages } from "@/shared/i18n/messages";
import { Button, buttonClasses } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import { SelectField } from "@/shared/ui/select-field";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const FILTER_THRESHOLD = 6;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

export async function generateMetadata(): Promise<Metadata> {
  const page = await pages.published.bySlug("rewards");
  return page ? pageMetadata(page, "/rewards") : {};
}

function monthYear(award: PublicAward): string {
  const date = new Date(Date.UTC(award.year, (award.month ?? 1) - 1, 1));
  return new Intl.DateTimeFormat("fr-FR", award.month ? { month: "long", year: "numeric", timeZone: "UTC" } : { year: "numeric", timeZone: "UTC" }).format(date);
}

function group(awards: PublicAward[], by: "none" | "year" | "category"): { key: string; title: string | null; items: PublicAward[] }[] {
  if (by === "none") return [{ key: "all", title: null, items: awards }];
  const groups = new Map<string, { key: string; title: string | null; items: PublicAward[] }>();
  for (const award of awards) {
    const key = by === "year" ? String(award.year) : (award.category?.id ?? "none");
    const title = by === "year" ? String(award.year) : (award.category?.name ?? "");
    const entry = groups.get(key) ?? { key, title, items: [] };
    entry.items.push(award);
    groups.set(key, entry);
  }
  return [...groups.values()];
}

// Rewards (docs/front-office/07 §4): a 404 as long as no award is published (menu entry and home block follow).
export default async function RewardsPage({ searchParams }: { searchParams: SearchParams }) {
  const [page, hasAwards] = await Promise.all([pages.published.bySlug("rewards"), rewards.published.hasAwards()]);
  if (!page || !hasAwards) notFound();

  const raw = await searchParams;
  const text = getMessages().contentPages.storefront.rewards;
  const options = await pages.published.moduleOptions("rewards");
  const everything = await rewards.published.list({ order: options.order });
  const year = Number(first(raw.annee)) || undefined;
  const categoryId = first(raw.categorie) || undefined;
  const awards = await rewards.published.list({ order: options.order, year, categoryId });
  const figures = options.keyFigures ? await rewards.published.keyFigures() : null;

  const productIds = [...new Set(awards.flatMap((award) => award.productIds))];
  const products = await rewards.products.byIds(productIds);
  const prices = Object.fromEntries((await pricing.display.pricesFor(productIds.map((productId) => ({ productId })))).map((price) => [price.productId, price.displayPrice]));
  const images = await loadImages([
    page.bannerId,
    ...awards.flatMap((award) => [award.photoId, award.trophyPhotoId, award.certificateId, ...award.ceremonyPhotoIds]),
    ...products.map((product) => product.imageId),
  ]);

  const years = [...new Set(everything.map((award) => award.year))].sort((a, b) => b - a);
  const categories = [...new Map(everything.flatMap((award) => (award.category ? [[award.category.id, award.category.name] as const] : []))).entries()];

  let index = 0;
  return (
    <div>
      <PageHeader eyebrow={text.eyebrow} title={page.title} lead={page.lead} banner={page.bannerId ? (images[page.bannerId] ?? null) : null} share={{ contentType: "reward", contentId: "rewards", path: "/rewards" }} />

      {figures ? (
        <dl className="grid grid-cols-3 gap-3 pb-6 text-center">
          {(["awards", "years", "events"] as const).map((key) => (
            <div key={key} className="rounded-m border border-border bg-surface p-4">
              <dd className="font-heading text-h2 font-black text-primary">{figures[key]}</dd>
              <dt className="text-small text-muted">{text.keyFigures[key]}</dt>
            </div>
          ))}
        </dl>
      ) : null}

      {everything.length > FILTER_THRESHOLD ? (
        <form method="get" role="search" aria-label={text.filtersLabel} className="flex flex-wrap items-end gap-3 pb-6">
          <SelectField label={text.year} name="annee" defaultValue={year ? String(year) : ""} placeholder={text.allYears} options={years.map((value) => ({ value: String(value), label: String(value) }))} />
          <SelectField label={text.category} name="categorie" defaultValue={categoryId ?? ""} placeholder={text.allCategories} options={categories.map(([value, label]) => ({ value, label }))} />
          <Button type="submit" variant="outline">
            {text.filter}
          </Button>
        </form>
      ) : null}

      {group(awards, options.grouping).map((section) => (
        <div key={section.key} className="flex flex-col">
          {section.title ? <h2 className="pt-4 font-display text-h2 uppercase leading-tight">{section.title}</h2> : null}
          {section.items.map((award) => {
            const imageFirst = index++ % 2 === 0;
            const main = award.photoId ? images[award.photoId] : undefined;
            const certificate = award.certificateId ? images[award.certificateId] : undefined;
            const pick = (id: string | null): MediaSummary[] => (id && images[id] && images[id]?.kind !== "pdf" ? [images[id] as MediaSummary] : []);
            const galleryImages = [...pick(award.trophyPhotoId), ...pick(award.certificateId), ...award.ceremonyPhotoIds.flatMap((id) => pick(id))];
            const worn = products.filter((product) => award.productIds.includes(product.id));
            return (
              <article key={award.slug} id={award.slug} className="grid scroll-mt-8 items-start gap-6 py-7 md:grid-cols-2 md:gap-8">
                {main ? (
                  <div className={cn("relative aspect-square w-full overflow-hidden rounded-m", imageFirst ? "md:order-1" : "md:order-2")}>
                    <MediaImage media={main} sizes="(min-width: 768px) 45vw, 100vw" />
                    <span aria-hidden="true" className="absolute inset-0 bg-ltdd-noir/20" />
                  </div>
                ) : null}
                <div className={cn("flex flex-col gap-4", imageFirst ? "md:order-2" : "md:order-1")}>
                  <h2 className="font-display text-h2 uppercase leading-tight">{award.name}</h2>
                  <dl className="grid grid-cols-2 gap-3 text-small">
                    <div>
                      <dt className="text-muted">{text.event}</dt>
                      <dd className="font-semibold">{award.event}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">{award.category?.name ?? ""}</dt>
                      <dd>{text.organizer.replace("{organizer}", award.organizer)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">{text.when}</dt>
                      <dd>{monthYear(award)}</dd>
                    </div>
                    {award.location ? (
                      <div>
                        <dt className="text-muted">{text.where}</dt>
                        <dd>{award.location}</dd>
                      </div>
                    ) : null}
                    <div>
                      <dt className="text-muted">{text.laureate}</dt>
                      <dd>{text.laureates[award.laureate]}</dd>
                    </div>
                  </dl>
                  <RichText doc={award.presentation} />
                  {galleryImages.length > 0 ? <MediaLightbox images={galleryImages} label={text.gallery.replace("{name}", award.name)} tinted /> : null}
                  {certificate?.kind === "pdf" ? (
                    <a href={certificate.url} target="_blank" rel="noopener noreferrer" className={buttonClasses("outline", "md", "self-start")}>
                      {text.certificatePdf}
                    </a>
                  ) : null}
                  {award.externalLink ? (
                    <a href={award.externalLink} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-2">
                      {text.externalLink}
                    </a>
                  ) : null}
                  {worn.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      <h3 className="font-heading text-h4 font-extrabold">{text.products}</h3>
                      <ProductReferenceCards products={worn} images={images} prices={prices} label={text.products} />
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ))}

      <nav aria-label={text.linksTitle} className="flex flex-wrap gap-3 py-6">
        <Link href="/store" className={buttonClasses("primary")}>
          {text.toStore}
        </Link>
        <Link href="/a-propos" className={buttonClasses("outline")}>
          {text.toAbout}
        </Link>
      </nav>
    </div>
  );
}
