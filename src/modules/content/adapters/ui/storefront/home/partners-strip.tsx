"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import type { MediaView } from "@/modules/media/ports/media-lookup";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "@/shared/ui/cn";
import { SectionHeading } from "@/shared/ui/section-heading";

export type HomePartner = {
  slug: string;
  name: string;
  // Initials or name shown when the partner has no logo.
  fallback: string;
  logoDark: MediaView | null;
  logoLight: MediaView | null;
  // Site of the partner; without it the card leads to the partner on the Partners page.
  link: string | null;
};

type PartnersStripProps = { numeral?: string; eyebrow: string; title: string; partners: HomePartner[]; speedSeconds: number; direction: "rightToLeft" | "leftToRight" };

function PartnerLogo({ partner }: { partner: HomePartner }) {
  const forDark = partner.logoDark ?? partner.logoLight;
  const forLight = partner.logoLight ?? partner.logoDark;
  if (!forDark || !forLight) {
    return <span className="partner-logo font-heading text-h4 font-black uppercase text-ltdd-noir">{partner.fallback}</span>;
  }
  const sizes = "10rem";
  return (
    <span className="partner-logo relative block h-12 w-32">
      {forDark === forLight ? (
        <MediaImage media={forDark} sizes={sizes} fit="contain" />
      ) : (
        <>
          <span className="only-dark-theme relative block size-full">
            <MediaImage media={forDark} sizes={sizes} fit="contain" />
          </span>
          <span className="only-light-theme relative block size-full">
            <MediaImage media={forLight} sizes={sizes} fit="contain" />
          </span>
        </>
      )}
    </span>
  );
}

// Card of the strip: the logo on a white plate; a click opens the partner's site in a new tab (FO-02.5).
function PartnerCard({ partner, hidden }: { partner: HomePartner; hidden: boolean }) {
  const text = getMessages().homePage.partners;
  const className = "partner-card grid h-20 w-44 place-items-center rounded-s bg-ltdd-blanc p-3";
  const common = { className, tabIndex: hidden ? -1 : undefined };
  return (
    <li className="px-3">
      {partner.link ? (
        <a href={partner.link} target="_blank" rel="noopener noreferrer" aria-label={`${text.visit.replace("{name}", partner.name)} ${text.newTab}`} {...common}>
          <PartnerLogo partner={partner} />
        </a>
      ) : (
        <Link href={`/partenaires#${partner.slug}`} prefetch={false} aria-label={text.page.replace("{name}", partner.name)} {...common}>
          <PartnerLogo partner={partner} />
        </Link>
      )}
    </li>
  );
}

// Section X of the home page (FO-02, A10): the strip scrolls continuously from right to left, stops on hover and on
// focus, and stops while the tab is hidden. The second copy of the list only serves the seamless loop: it is hidden
// from assistive technologies and the keyboard. With reduced motion the strip becomes a list to scroll by hand.
export function PartnersStrip({ numeral, eyebrow, title, partners, speedSeconds, direction }: PartnersStripProps) {
  const text = getMessages().homePage.partners;
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    const update = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  return (
    <section className="flex flex-col gap-5 py-7" aria-label={title}>
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <SectionHeading numeral={numeral} eyebrow={eyebrow} title={title} />
        <Link href="/partenaires" className="inline-flex min-h-11 items-center gap-2 self-start font-heading text-small font-bold uppercase underline-offset-4 hover:underline md:self-auto">
          {text.all}
          <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
      <div className="marquee" data-testid="partners-strip">
        <div className={cn("marquee-track", direction === "leftToRight" && "is-reverse", tabHidden && "is-tab-hidden")} style={{ "--marquee-duration": `${speedSeconds}s` } as CSSProperties}>
          <ul aria-label={text.list} className="flex shrink-0">
            {partners.map((partner) => (
              <PartnerCard key={partner.slug} partner={partner} hidden={false} />
            ))}
          </ul>
          <ul aria-hidden="true" className="marquee-track-copy flex shrink-0">
            {partners.map((partner) => (
              <PartnerCard key={partner.slug} partner={partner} hidden />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
