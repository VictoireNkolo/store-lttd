"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import type { CartLine } from "@/shared/cart/cart-lines";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { cn } from "@/shared/ui/cn";
import type { VerifiedCartLine } from "./use-cart-verification";

type CartLineItemProps = {
  line: CartLine;
  verified: VerifiedCartLine | undefined;
  // false while the server has not answered: prices are never shown from the browser's own data.
  known: boolean;
  onQuantity: (variantId: string, quantity: number) => void;
  onRemove: (variantId: string) => void;
  compact?: boolean;
};

const price = (amount: number) => formatPrice(fcfa(amount));

export function CartLineItem({ line, verified, known, onQuantity, onRemove, compact = false }: CartLineItemProps) {
  const text = getMessages().commerce.cart;
  const name = verified?.productName ?? line.ref;
  const max = verified?.maxQuantity ?? 0;
  const issue = known && !verified ? "unavailable" : (verified?.issue ?? null);

  return (
    <li className={cn("flex gap-3 border-b border-border py-4", issue && "rounded-m bg-surface-2 px-2")} data-testid="cart-line">
      <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-s bg-surface-2">
        {verified?.image ? <MediaImage media={verified.image} sizes="80px" /> : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-heading text-small font-bold">{name}</p>
        <p className="text-caption text-muted">
          {compact ? null : <span>{text.reference.replace("{ref}", verified?.productRef ?? line.ref)} · </span>}
          {text.variant.replace("{size}", verified?.size ?? line.size).replace("{color}", verified?.color ?? line.color)}
        </p>
        {verified && !compact ? (
          <p className="text-caption">
            <span className="sr-only">{text.unitPrice} : </span>
            <span className="font-heading font-bold tabular-nums">{price(verified.unitPrice)}</span>
            {verified.unitPrice < verified.referencePrice ? (
              <s className="ml-2 tabular-nums text-muted">
                <span className="sr-only">{text.referencePrice} : </span>
                {price(verified.referencePrice)}
              </s>
            ) : null}
            {verified.badgeLabel ? <span className="ml-2 rounded-pill bg-danger px-2 font-heading text-caption font-bold text-on-danger">{verified.badgeLabel}</span> : null}
          </p>
        ) : null}
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="grid size-11 place-items-center rounded-m border border-border hover:bg-surface-2 disabled:opacity-50"
            aria-label={text.decrease.replace("{name}", name)}
            disabled={line.quantity <= 1}
            onClick={() => onQuantity(line.variantId, line.quantity - 1)}
          >
            <Minus size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <output className="min-w-8 text-center font-heading font-bold tabular-nums" aria-label={text.quantity.replace("{name}", name)}>
            {line.quantity}
          </output>
          <button
            type="button"
            className="grid size-11 place-items-center rounded-m border border-border hover:bg-surface-2 disabled:opacity-50"
            aria-label={text.increase.replace("{name}", name)}
            disabled={!known || line.quantity >= max}
            onClick={() => onQuantity(line.variantId, line.quantity + 1)}
          >
            <Plus size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        {known && verified && issue === null && line.quantity >= max ? <p className="text-caption text-muted">{text.maxReached}</p> : null}
        {issue === "unavailable" ? (
          <p className="text-caption text-danger-text" role="status">
            {text.unavailable}
          </p>
        ) : null}
        {issue === "insufficientStock" && verified ? (
          <p className="flex flex-wrap items-center gap-2 text-caption text-danger-text" role="status">
            {text.onlyLeft.replace("{count}", String(verified.maxQuantity))}
            <button type="button" className="min-h-11 font-semibold underline" onClick={() => onQuantity(line.variantId, verified.maxQuantity)}>
              {text.fix.replace("{count}", String(verified.maxQuantity))}
            </button>
          </p>
        ) : null}
      </div>
      <div className="flex flex-col items-end justify-between gap-2">
        {verified && issue === null ? <span className="font-heading text-small font-black tabular-nums">{price(verified.lineTotal)}</span> : <span />}
        <button
          type="button"
          className="grid size-11 place-items-center rounded-m text-muted hover:bg-surface-2 hover:text-text"
          aria-label={text.remove.replace("{name}", name)}
          onClick={() => onRemove(line.variantId)}
        >
          <Trash2 size={20} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}
