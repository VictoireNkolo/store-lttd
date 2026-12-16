import type { ReactNode } from "react";
import { cartReassurance } from "@/modules/content/adapters/in/next/page-view";
import { StorefrontFrame } from "@/modules/content/adapters/ui/storefront/storefront-frame";
import { CartDrawer } from "@/modules/orders/adapters/ui/cart-drawer";
import { CartProvider } from "@/shared/contexts/cart-context";
import { ModalProvider } from "@/shared/contexts/modal-context";

// Providers and common template of the storefront (docs/front-office/01).
export default async function StorefrontLayout({ children }: { children: ReactNode }) {
  const reassurance = await cartReassurance();
  return (
    <CartProvider>
      <ModalProvider>
        <StorefrontFrame>{children}</StorefrontFrame>
        <CartDrawer reassurance={reassurance} />
      </ModalProvider>
    </CartProvider>
  );
}
