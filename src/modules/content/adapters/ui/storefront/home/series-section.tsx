import Link from "next/link";
import { SeriesVisual } from "@/modules/catalog/adapters/ui/series-visual";
import type { BrandView, SeriesCardView } from "@/modules/catalog/ports/storefront-views";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { getMessages } from "@/shared/i18n/messages";
import { SectionHeading } from "@/shared/ui/section-heading";

type SeriesSectionProps = { numeral?: string; eyebrow: string; title: string; series: SeriesCardView[] };

// The series (FO-02 §VI): the visual stays intact on a neutral background, with the name, the hook and the link.
export function SeriesSection({ numeral, eyebrow, title, series }: SeriesSectionProps) {
  const text = getMessages().homePage.series;
  return (
    <section className="flex flex-col gap-5 py-7" aria-label={title}>
      <SectionHeading numeral={numeral} eyebrow={eyebrow} title={title} />
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {series.map((item) => (
          <li key={item.slug}>
            <Link href={`/series/${item.slug}`} prefetch={false} className="ltdd-hover-focus flex h-full flex-col overflow-hidden rounded-s border border-border bg-surface">
              <SeriesVisual visual={item.visual} background={item.background} sizes="(min-width: 1024px) 20vw, 50vw" />
              <span className="flex flex-col gap-1 p-3">
                <span className="font-display text-h4 uppercase">{item.name}</span>
                {item.description ? <span className="line-clamp-2 text-small text-muted">{item.description}</span> : null}
                <span className="font-heading text-small font-bold uppercase">{text.see}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

type BrandsSectionProps = { eyebrow: string; title: string; brands: BrandView[] };

// Logos of the brands (FO-02): hidden while there is a single brand.
export function BrandsSection({ eyebrow, title, brands }: BrandsSectionProps) {
  const text = getMessages().homePage.brands;
  return (
    <section className="flex flex-col gap-3 py-7" aria-label={title || eyebrow}>
      <ul className="flex flex-wrap items-center justify-center gap-6">
        {brands.map((brand) => (
          <li key={brand.slug}>
            <Link href={`/marques/${brand.slug}`} prefetch={false} aria-label={text.visit.replace("{name}", brand.name)} className="grid min-h-11 place-items-center">
              {brand.logoDark || brand.logoLight ? (
                <span className="relative block h-12 w-32">
                  {brand.logoDark ? (
                    <span className="only-dark-theme relative block size-full">
                      <MediaImage media={brand.logoDark} sizes="128px" fit="contain" />
                    </span>
                  ) : null}
                  {brand.logoLight ? (
                    <span className="only-light-theme relative block size-full">
                      <MediaImage media={brand.logoLight} sizes="128px" fit="contain" />
                    </span>
                  ) : null}
                </span>
              ) : (
                <span className="font-display text-h4 uppercase">{brand.name}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
