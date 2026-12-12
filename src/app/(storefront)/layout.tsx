import type { ReactNode } from "react";
import { CartDrawer } from "@/modules/orders/adapters/ui/cart-drawer";
import { CartProvider } from "@/shared/contexts/cart-context";
import { getMessages } from "@/shared/i18n/messages";
import { TricolorBand } from "@/shared/ui/tricolor-band";

export default function StorefrontLayout({ children }: { children: ReactNode }) {
  const messages = getMessages();

  return (
    <CartProvider>
      <a
        href="#contenu"
        className="sr-only z-50 bg-primary px-4 py-2 font-heading font-bold text-on-primary focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {messages.layout.skipToContent}
      </a>
      <TricolorBand />
      <main id="contenu" className="mx-auto min-h-screen w-full max-w-container px-4 md:px-5">
        {children}
      </main>
      <TricolorBand />
      <CartDrawer />
    </CartProvider>
  );
}
