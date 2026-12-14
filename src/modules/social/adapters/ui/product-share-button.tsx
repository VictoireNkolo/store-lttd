"use client";

import { productPath } from "@/shared/contexts/product-path";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { ShareButton } from "./share-button";

type ProductShareButtonProps = {
  product: { id: string; slug: string; name: string; brand?: string; price: { referencePrice: number; displayPrice: number } };
  showLabel?: boolean;
  className?: string;
};

// Share button of a product (card and modal): the prices are the ones computed by the server for the card.
export function ProductShareButton({ product, showLabel, className }: ProductShareButtonProps) {
  return (
    <ShareButton
      showLabel={showLabel}
      className={className}
      subject={{
        contentType: "product",
        contentId: product.id,
        name: product.name,
        brand: product.brand ?? "",
        referencePrice: formatPrice(fcfa(product.price.referencePrice)),
        displayedPrice: formatPrice(fcfa(product.price.displayPrice)),
        path: productPath(product.slug),
      }}
    />
  );
}
