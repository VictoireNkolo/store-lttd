import type { ReactNode } from "react";
import { settings, social, storefront } from "@/composition-root";
import { ShareProvider } from "@/modules/social/adapters/ui/share-provider";
import { UtmTracker } from "@/modules/social/adapters/ui/utm-tracker";
import { appOrigin } from "@/shared/http/app-origin";
import { ProductModalHost } from "@/modules/catalog/adapters/ui/product-modal-host";
import { enabledAnimationNames } from "../../../application/home-content";
import { getMessages } from "@/shared/i18n/messages";
import { TricolorBand } from "@/shared/ui/tricolor-band";
import { AnnouncementBar } from "./announcement-bar";
import { FloatingActions } from "./floating-actions";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

function whatsappUrl(number: string, introduction: string): string | null {
  const digits = number.replace(/\D/g, "");
  if (digits === "") return null;
  return `https://wa.me/${digits}${introduction ? `?text=${encodeURIComponent(introduction)}` : ""}`;
}

// The common template of every storefront page (FO-01 §1): skip link, tricolor band, announcement bar, sticky
// header, content, footer and floating elements. The wrapper lists the animations that are on (`data-anim`).
export async function StorefrontFrame({ children }: { children: ReactNode }) {
  const messages = getMessages();
  const [shell, menuCatalog, homeSettings, appearance, contact, identity, whatsapp, socialAccounts, shareSettings] = await Promise.all([
    storefront.content.shell(),
    storefront.catalog.menu(),
    storefront.content.homeSettings(),
    settings.reader.get("appearance"),
    settings.reader.get("contactDetails"),
    settings.reader.get("identity"),
    settings.reader.get("whatsapp"),
    social.published.accounts(),
    social.published.shareSettings(),
  ]);
  const whatsappHref = whatsappUrl(whatsapp.number, whatsapp.introduction);

  return (
    <ShareProvider settings={shareSettings} origin={appOrigin()}>
    <div data-anim={enabledAnimationNames(homeSettings.animations, appearance.animationsEnabled).join(" ")} className="flex min-h-screen flex-col">
      <a href="#contenu" className="sr-only z-50 bg-primary px-4 py-2 font-heading font-bold text-on-primary focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        {messages.layout.skipToContent}
      </a>
      <TricolorBand />
      <AnnouncementBar messages={shell.announcements} />
      <SiteHeader mainMenu={shell.mainMenu} menuCatalog={menuCatalog} menuBanners={shell.menuBanners} whatsappHref={whatsappHref} popularSearches={shell.popularSearches} socialAccounts={socialAccounts} />
      <main id="contenu" className="mx-auto w-full max-w-container flex-1 px-4 md:px-5">
        {children}
      </main>
      <SiteFooter shell={shell} contact={contact} motto={identity.brandMotto} socialAccounts={socialAccounts} />
      <FloatingActions whatsappHref={whatsappHref} />
      <ProductModalHost whatsappNumber={whatsapp.number} />
      <UtmTracker />
    </div>
    </ShareProvider>
  );
}
