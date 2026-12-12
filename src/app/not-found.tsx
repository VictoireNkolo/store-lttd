import Link from "next/link";
import { StorefrontFrame } from "@/modules/content/adapters/ui/storefront/storefront-frame";
import { CartProvider } from "@/shared/contexts/cart-context";
import { ModalProvider } from "@/shared/contexts/modal-context";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";

// 404 page (FO-01): the storefront frame around a message that leads back to the shop.
export default function NotFound() {
  const text = getMessages().shell.notFound;
  return (
    <CartProvider>
      <ModalProvider>
        <StorefrontFrame>
          <section className="flex min-h-96 flex-col items-start justify-center gap-4 py-9">
            <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.eyebrow}</p>
            <h1 className="font-display text-h1 uppercase leading-tight md:text-display-l">{text.title}</h1>
            <p className="max-w-prose text-muted">{text.text}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/" className={buttonClasses("primary")}>
                {text.home}
              </Link>
              <Link href="/store" className={buttonClasses("outline")}>
                {text.store}
              </Link>
            </div>
          </section>
        </StorefrontFrame>
      </ModalProvider>
    </CartProvider>
  );
}
