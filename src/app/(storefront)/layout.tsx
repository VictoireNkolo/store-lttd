import type { ReactNode } from "react";
import { StorefrontFrame } from "@/modules/content/adapters/ui/storefront/storefront-frame";
import { CartProvider } from "@/shared/contexts/cart-context";
import { ModalProvider } from "@/shared/contexts/modal-context";

// Providers and common template of the storefront (docs/front-office/01).
// The cart drawer is mounted by the orders lot next to the frame, inside `CartProvider`.
export default function StorefrontLayout({ children }: { children: ReactNode }) {
  return (
    <CartProvider>
      <ModalProvider>
        <StorefrontFrame>{children}</StorefrontFrame>
        {/* CART_DRAWER_MOUNT: <CartDrawer /> (orders lot) */}
      </ModalProvider>
    </CartProvider>
  );
}
