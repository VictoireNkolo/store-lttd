"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { ProductShareButton } from "@/modules/social/adapters/ui/product-share-button";
import { useModal } from "@/shared/contexts/modal-context";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import { PriceTag } from "@/shared/ui/price-tag";
import { productPath } from "@/shared/contexts/modal-context";
import type { ProductBadge, ProductCardView } from "../../application/storefront-types";

type ProductCardProps = {
  product: ProductCardView;
  // Position in the grid, for the staggered appearance (A11).
  index?: number;
  sizes?: string;
  priority?: boolean;
};

const BADGE_TONES: Record<ProductBadge, string> = {
  new: "bg-primary text-on-primary",
  staffPick: "bg-surface-2 text-text",
  bestSeller: "bg-surface-2 text-text",
  comingSoon: "bg-surface-2 text-muted",
  soldOut: "bg-surface-2 text-muted",
};

const CAN_ORDER = (badges: ProductBadge[]) => !badges.includes("soldOut") && !badges.includes("comingSoon");

// Product card (FO-03 §5): the whole card opens the full modal; "Commander" opens the compact one.
// The link keeps a real address, so that the product can be reached without JavaScript and by search engines.
export function ProductCard({ product, index = 0, sizes = "(min-width: 1024px) 25vw, 50vw", priority }: ProductCardProps) {
  const text = getMessages().store.card;
  const { openProduct } = useModal();
  const open = (mode: "full" | "compact") => (event: MouseEvent) => {
    event.preventDefault();
    openProduct(product.slug, mode);
  };

  return (
    <article className="card-in group relative flex flex-col gap-3" style={{ "--i": index } as React.CSSProperties}>
      <div className="ltdd-hover-focus relative aspect-4-5 overflow-hidden rounded-s bg-surface-2">
        {product.image ? <MediaImage media={product.image} sizes={sizes} priority={priority} /> : null}
        {product.badges.length > 0 ? (
          <ul className="absolute left-2 top-2 flex flex-col items-start gap-1">
            {product.badges.map((badge) => (
              <li key={badge} className={cn("rounded-pill px-2 py-1 font-heading text-caption font-bold uppercase tracking-wider", BADGE_TONES[badge])}>
                {text.badges[badge]}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <ProductShareButton product={product} className="absolute right-2 top-2 z-10" />
      <div className="flex flex-1 flex-col gap-1">
        {product.series ? <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{product.series.name}</p> : null}
        <h3 className="font-heading text-body font-bold leading-heading">
          <Link href={productPath(product.slug)} prefetch={false} onClick={open("full")} className="after:absolute after:inset-0" aria-label={text.details_for.replace("{name}", product.name)}>
            {product.name}
          </Link>
        </h3>
        <PriceTag price={product.price} />
      </div>
      <div className="relative z-10 grid grid-cols-2 gap-2">
        {CAN_ORDER(product.badges) ? (
          <button type="button" onClick={open("compact")} className={buttonClasses("whatsapp", "sm", "btn-coin")} aria-label={text.order_for.replace("{name}", product.name)}>
            {text.order}
          </button>
        ) : (
          <span aria-hidden="true" />
        )}
        <button type="button" onClick={open("full")} className={buttonClasses("outline", "sm", CAN_ORDER(product.badges) ? undefined : "col-span-2")}>
          {text.details}
        </button>
      </div>
    </article>
  );
}
