import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import type { MediaView } from "@/modules/media/ports/media-lookup";
import { getMessages } from "@/shared/i18n/messages";
import { SectionHeading } from "@/shared/ui/section-heading";

export type AmbassadorLook = { slug: string; displayName: string; caption: string; portrait: MediaView | null };

type AmbassadorsWallProps = { numeral?: string; eyebrow: string; title: string; looks: AmbassadorLook[] };

// Section VII of the home page (FO-02): the wall of looks. Only ambassadors whose consent is valid reach this
// component (the ambassadors port applies the rule); each look leads to its profile.
export function AmbassadorsWall({ numeral, eyebrow, title, looks }: AmbassadorsWallProps) {
  const text = getMessages().homePage.ambassadors;
  return (
    <section className="flex flex-col gap-5 py-7" aria-label={title}>
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <SectionHeading numeral={numeral} eyebrow={eyebrow} title={title} />
        <Link href="/ambassadeurs" className="inline-flex min-h-11 items-center gap-2 self-start font-heading text-small font-bold uppercase underline-offset-4 hover:underline md:self-auto">
          {text.all}
          <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
      <ul aria-label={text.wall} className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {looks.map((look) => (
          <li key={look.slug}>
            <Link href={`/ambassadeurs#${look.slug}`} prefetch={false} aria-label={text.profile.replace("{name}", look.displayName)} className="ltdd-hover-focus group flex flex-col gap-2">
              <span className="relative block aspect-4-5 overflow-hidden rounded-s bg-surface-2">
                {look.portrait ? <MediaImage media={look.portrait} sizes="(min-width: 1024px) 16vw, (min-width: 768px) 30vw, 45vw" /> : null}
              </span>
              <span className="flex flex-col">
                <span className="font-heading text-small font-bold">{look.displayName}</span>
                {look.caption ? <span className="text-caption text-muted">{look.caption}</span> : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
