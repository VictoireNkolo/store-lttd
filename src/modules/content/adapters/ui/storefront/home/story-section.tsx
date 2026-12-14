import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import type { MediaView } from "@/modules/media/ports/media-lookup";
import { RewardMedia } from "@/modules/rewards/adapters/ui/reward-media";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { SectionHeading } from "@/shared/ui/section-heading";

export type HomeStory = {
  portrait: MediaView | null;
  caption: string;
  excerpt: string;
  // Brand motto of the identity settings, shown as the quotation.
  motto: string;
  href: string;
};

export type HomeAward = { slug: string; name: string; year: number; dateLabel: string; location: string; photo: MediaView | null };

type StorySectionProps = { numeral?: string; eyebrow: string; title: string; story: HomeStory | null; awards: HomeAward[] };

// Section VIII of the home page (FO-02): "Notre histoire", then "Nos récompenses" (hidden when there is none).
// Each part is left out when its content does not exist; the slot hides the whole section when both are missing.
export function StorySection({ numeral, eyebrow, title, story, awards }: StorySectionProps) {
  const text = getMessages().homePage.story;
  return (
    <section className="flex flex-col gap-6 py-7" aria-label={title}>
      <SectionHeading numeral={numeral} eyebrow={eyebrow} title={title} />

      {story ? (
        <div className="grid items-center gap-6 md:grid-cols-3 md:gap-8">
          {story.portrait ? (
            <figure className="flex flex-col gap-2">
              <div className="relative aspect-4-5 w-full overflow-hidden rounded-s bg-surface-2">
                <MediaImage media={story.portrait} sizes="(min-width: 768px) 30vw, 100vw" />
              </div>
              {story.caption ? <figcaption className="text-small text-muted">{story.caption}</figcaption> : null}
            </figure>
          ) : null}
          <div className="flex flex-col items-start gap-4 md:col-span-2">
            {story.motto ? <blockquote className="font-display text-h2 uppercase leading-tight">{story.motto}</blockquote> : null}
            {story.excerpt ? <p className="text-muted">{story.excerpt}</p> : null}
            <Link href={story.href} className={buttonClasses("outline")}>
              {text.read}
              <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : null}

      {awards.length > 0 ? (
        <div className="flex flex-col gap-4">
          <h3 className="font-display text-h3 uppercase leading-tight">{text.rewardsTitle}</h3>
          <ul aria-label={text.rewardsList} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {awards.map((award) => (
              <li key={award.slug} className="flex flex-col gap-3">
                {award.photo ? <RewardMedia photo={award.photo} year={award.year} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" /> : null}
                <div className="flex flex-col gap-1">
                  <h4 className="font-heading text-body-l font-bold">{award.name}</h4>
                  <p className="text-small text-muted">{[award.dateLabel, award.location].filter(Boolean).join(" · ")}</p>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/rewards" className="inline-flex min-h-11 items-center gap-2 self-start font-heading text-small font-bold uppercase underline-offset-4 hover:underline">
            {text.allRewards}
            <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </section>
  );
}
