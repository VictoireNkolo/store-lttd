import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Countdown } from "@/modules/campaigns/adapters/ui/countdown";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import type { MediaView } from "@/modules/media/ports/media-lookup";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import { SectionHeading } from "@/shared/ui/section-heading";

export type SalesBannerCampaign = {
  name: string;
  badgeLabel: string;
  intro: string;
  href: string;
  endsAt: string;
  // Server time at the moment of rendering: the countdown never reads the clock of the phone.
  serverNow: string;
  showCountdown: boolean;
  banner: MediaView | null;
  mobileBanner: MediaView | null;
};

type SalesBannerProps = { numeral?: string; eyebrow: string; title: string; campaign: SalesBannerCampaign };

// Section V of the home page (FO-02): the banner of the running campaign, its countdown and the way to the sales page.
export function SalesBanner({ numeral, eyebrow, title, campaign }: SalesBannerProps) {
  const text = getMessages().homePage.sales;
  const desktop = campaign.banner ?? campaign.mobileBanner;
  const mobile = campaign.mobileBanner ?? campaign.banner;
  const heading = title || campaign.name;
  return (
    <section className="flex flex-col gap-5 py-7" aria-label={heading} data-testid="home-sales">
      <SectionHeading numeral={numeral} eyebrow={eyebrow} title={heading} />
      <div className={cn("relative isolate flex items-end overflow-hidden rounded-s border border-border bg-surface-2", (desktop || mobile) && "min-h-80")}>
        {mobile ? (
          <div className="absolute inset-0 -z-10 md:hidden">
            <MediaImage media={mobile} sizes="100vw" />
          </div>
        ) : null}
        {desktop ? (
          <div className="absolute inset-0 -z-10 hidden md:block">
            <MediaImage media={desktop} sizes="(min-width: 1320px) 1320px, 100vw" />
          </div>
        ) : null}
        <div className="flex w-full flex-col items-start gap-4 bg-bg p-5 md:max-w-xl">
          {campaign.badgeLabel ? <span className="rounded-pill bg-danger px-3 py-1 font-heading text-small font-black text-on-danger">{campaign.badgeLabel}</span> : null}
          {campaign.intro ? <p className="whitespace-pre-line text-muted">{campaign.intro}</p> : null}
          {campaign.showCountdown ? <Countdown endsAt={campaign.endsAt} serverNow={campaign.serverNow} /> : null}
          <Link href={campaign.href} className={buttonClasses("outline")}>
            {text.see}
            <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
