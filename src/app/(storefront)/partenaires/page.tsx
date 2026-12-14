import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pages, partners } from "@/composition-root";
import { loadImages, pageMetadata } from "@/modules/content/adapters/in/next/page-view";
import { PageHeader } from "@/modules/content/adapters/ui/page-header";
import { PartnerCard } from "@/modules/partners/adapters/ui/partner-card";
import type { PublicPartner } from "@/modules/partners/application/partner";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const page = await pages.published.bySlug("partenaires");
  return page ? pageMetadata(page, "/partenaires") : {};
}

function groupByType(list: PublicPartner[]): { type: PublicPartner["category"]; items: PublicPartner[] }[] {
  const groups = new Map<string, { type: PublicPartner["category"]; items: PublicPartner[] }>();
  for (const partner of list) {
    const group = groups.get(partner.category.slug) ?? { type: partner.category, items: [] };
    group.items.push(partner);
    groups.set(partner.category.slug, group);
  }
  return [...groups.values()];
}

// Nos partenaires (docs/front-office/07 §5): a 404 as long as no partner is published.
export default async function PartnersPage({ searchParams }: { searchParams: SearchParams }) {
  const [page, hasPartners] = await Promise.all([pages.published.bySlug("partenaires"), partners.published.hasPagePartners()]);
  if (!page || !hasPartners) notFound();

  const raw = (await searchParams).type;
  const requested = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  const text = getMessages().contentPages.storefront.partners;
  const [types, options] = await Promise.all([partners.published.typesOnPage(), pages.published.moduleOptions("partenaires")]);
  const typeSlug = types.some((type) => type.slug === requested) ? requested : undefined;
  const list = await partners.published.forPage({ typeSlug });
  const logos = await loadImages([...list.flatMap((partner) => [partner.logoDarkId, partner.logoLightId]), page.bannerId]);
  const filterLink = "inline-flex min-h-11 items-center rounded-pill border px-4 font-heading text-small font-bold";

  return (
    <div>
      <PageHeader eyebrow={text.eyebrow} title={page.title} lead={page.lead} banner={page.bannerId ? (logos[page.bannerId] ?? null) : null} share={{ contentType: "page", contentId: "partenaires", path: "/partenaires" }} />
      <nav aria-label={text.filtersLabel} className="flex flex-wrap gap-2 pb-5">
        <Link href="/partenaires" aria-current={typeSlug ? undefined : "page"} className={cn(filterLink, typeSlug ? "border-border text-muted" : "border-primary text-text")}>
          {text.allTypes}
        </Link>
        {types.map((type) => (
          <Link key={type.slug} href={`/partenaires?type=${type.slug}`} aria-current={typeSlug === type.slug ? "page" : undefined} className={cn(filterLink, typeSlug === type.slug ? "border-primary text-text" : "border-border text-muted")}>
            {type.name}
          </Link>
        ))}
      </nav>

      {options.groupByType && !typeSlug ? (
        groupByType(list).map((group) => (
          <section key={group.type.slug} aria-labelledby={`type-${group.type.slug}`} className="pb-6">
            <h2 id={`type-${group.type.slug}`} className="pb-3 font-display text-h3 uppercase leading-tight">
              {group.type.name}
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map((partner) => (
                <PartnerCard key={partner.slug} partner={partner} logos={logos} />
              ))}
            </ul>
          </section>
        ))
      ) : (
        <ul className="grid gap-4 pb-6 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((partner) => (
            <PartnerCard key={partner.slug} partner={partner} logos={logos} />
          ))}
        </ul>
      )}

      <section id="devenir" className="my-6 flex flex-col items-start gap-3 rounded-m border border-border bg-surface p-6">
        <h2 className="font-display text-h3 uppercase leading-tight">{text.becomePartnerTitle}</h2>
        <p className="max-w-prose text-muted">{text.becomePartnerText}</p>
        <Link href="/contact?objet=Devenir%20partenaire&origine=partenaires" className={buttonClasses("primary")}>
          {text.becomePartnerButton}
        </Link>
      </section>
    </div>
  );
}
