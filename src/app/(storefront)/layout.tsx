import type { ReactNode } from "react";
import { StorefrontFrame } from "@/modules/content/adapters/ui/storefront/storefront-frame";
import { CartDrawer } from "@/modules/orders/adapters/ui/cart-drawer";
import { CartProvider } from "@/shared/contexts/cart-context";
import { ModalProvider } from "@/shared/contexts/modal-context";

// Providers and common template of the storefront (docs/front-office/01).
export default function StorefrontLayout({ children }: { children: ReactNode }) {
  return (
    <CartProvider>
      <ModalProvider>
        <StorefrontFrame>{children}</StorefrontFrame>
        <CartDrawer />
      </ModalProvider>
    </CartProvider>
  );
}
