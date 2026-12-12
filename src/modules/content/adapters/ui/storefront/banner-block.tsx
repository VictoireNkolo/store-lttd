import Link from "next/link";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { buttonClasses } from "@/shared/ui/button";
import type { BannerView } from "../../../application/storefront-content";

type BannerBlockProps = { banner: BannerView; priority?: boolean };

// A reusable banner (BO-06 §3): desktop and mobile images, text and button come from the admin.
export function BannerBlock({ banner, priority }: BannerBlockProps) {
  const desktop = banner.image;
  const mobile = banner.mobileImage ?? banner.image;
  return (
    <section aria-label={banner.title || undefined} className="relative isolate flex min-h-64 items-end overflow-hidden rounded-s bg-surface-2">
      {mobile ? (
        <div className="absolute inset-0 -z-10 md:hidden">
          <MediaImage media={mobile} sizes="100vw" priority={priority} />
        </div>
      ) : null}
      {desktop ? (
        <div className="absolute inset-0 -z-10 hidden md:block">
          <MediaImage media={desktop} sizes="(min-width: 1320px) 1320px, 100vw" priority={priority} />
        </div>
      ) : null}
      <div className="flex w-full flex-col items-start gap-2 bg-bg p-5 md:max-w-lg">
        {banner.title ? <h2 className="font-display text-h2 uppercase leading-tight">{banner.title}</h2> : null}
        {banner.text ? <p className="text-muted">{banner.text}</p> : null}
        {banner.buttonLabel && banner.link ? (
          <Link href={banner.link} className={buttonClasses("outline", "md", "mt-2")}>
            {banner.buttonLabel}
          </Link>
        ) : null}
      </div>
    </section>
  );
}
