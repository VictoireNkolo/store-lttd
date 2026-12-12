"use client";

import { useEffect, useState } from "react";
import { useModal } from "@/shared/contexts/modal-context";
import type { ProductDetailView } from "../../application/storefront-types";
import { productModalCache } from "./product-modal-cache";
import { ProductModalDialog } from "./product-modal-dialog";

type ProductPageModalProps = { product: ProductDetailView; whatsappNumber: string };

// The modal of `/store/produit/[slug]`, rendered by the server (title, price and content are in the HTML without
// JavaScript). Once the page is interactive, the modal is handed over to the host of the layout, which also
// handles the history, and this copy steps aside.
export function ProductPageModal({ product, whatsappNumber }: ProductPageModalProps) {
  const { adoptDirectEntry, close, setProductMode } = useModal();
  const [mode, setMode] = useState<"full" | "compact">("full");
  const [handedOver, setHandedOver] = useState(false);

  useEffect(() => {
    productModalCache.set(product.slug, product);
    adoptDirectEntry(product.slug);
    setHandedOver(true);
  }, [adoptDirectEntry, product]);

  if (handedOver) return null;
  return (
    <ProductModalDialog
      product={product}
      mode={mode}
      whatsappNumber={whatsappNumber}
      onClose={close}
      onShowDetails={() => {
        setMode("full");
        setProductMode("full");
      }}
    />
  );
}
