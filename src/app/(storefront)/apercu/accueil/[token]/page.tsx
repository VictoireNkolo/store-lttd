import type { Metadata } from "next";
import { settings, storefront } from "@/composition-root";
import { BannerBlock } from "@/modules/content/adapters/ui/storefront/banner-block";
import { HeroSlider } from "@/modules/content/adapters/ui/storefront/home/hero-slider";
import { PreviewExpired, PreviewNotice } from "@/shared/ui/preview-notice";
import { previewSecret } from "@/shared/http/preview-secret";
import { getMessages } from "@/shared/i18n/messages";
import { verifyPreviewToken } from "@/shared/kernel/preview-token";

export const metadata: Metadata = { title: getMessages().adminTools.preview.title, robots: { index: false, follow: false }, referrer: "no-referrer" };

// Never cached: the page shows an unpublished slide or banner for a few minutes to whoever holds the signed link.
export const dynamic = "force-dynamic";

// Preview of a home slide or a banner, whatever its status or period (decision of 17 Dec 2026): the storefront section
// rendered with it (the hero with this slide, or the banner block), under the preview notice. Nothing is orderable.
export default async function HomeItemPreviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const secret = previewSecret();
  const subject = secret ? verifyPreviewToken(token, secret, new Date()) : null;

  if (subject?.kind === "slide") {
    const slide = await storefront.preview.slide(subject.id);
    if (slide) {
      const [home, identity] = await Promise.all([storefront.content.home(), settings.reader.get("identity")]);
      const eyebrow = home.sections.find((section) => section.key === "hero")?.subtitle ?? "";
      return (
        <>
          <PreviewNotice />
          <HeroSlider slides={[slide]} settings={home.settings.slider} motto={identity.brandMotto} eyebrow={eyebrow} />
        </>
      );
    }
  }

  if (subject?.kind === "banner") {
    const found = await storefront.preview.banner(subject.id);
    if (found) {
      return (
        <div className="flex flex-col gap-6 py-6">
          <PreviewNotice />
          <BannerBlock banner={found.banner} priority />
        </div>
      );
    }
  }

  return <PreviewExpired configured={secret !== null} />;
}
