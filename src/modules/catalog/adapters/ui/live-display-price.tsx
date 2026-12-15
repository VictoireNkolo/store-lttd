"use client";

import { useEffect, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa } from "@/shared/kernel/money";
import { Price } from "@/shared/ui/price";
import { previewDisplayPriceAction, type PricePreview } from "../in/next/product-actions";

const DEBOUNCE_MS = 300;

// Displayed price of the reference price being typed (BO-05 §6). The amount always comes from the server
// (campaigns port): the browser only shows it.
export function LiveDisplayPrice({ productId, basePrice }: { productId: string | null; basePrice: string }) {
  const text = getMessages().admin.products.livePrice;
  const [preview, setPreview] = useState<PricePreview | null>(null);
  const amount = Number(basePrice);
  const valid = productId !== null && Number.isInteger(amount) && amount > 0;

  useEffect(() => {
    if (!valid || productId === null) return;
    let current = true;
    const timer = setTimeout(async () => {
      const result = await previewDisplayPriceAction({ productId, basePrice: amount });
      if (current) setPreview(result);
    }, DEBOUNCE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [productId, amount, valid]);

  return (
    <div className="flex flex-col gap-1 rounded-m border border-border bg-surface-2 p-3" aria-live="polite" data-testid="live-display-price">
      <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.label}</p>
      {productId === null ? (
        <p className="text-small text-muted">{text.afterSave}</p>
      ) : preview && valid ? (
        <>
          <Price amount={fcfa(preview.displayPrice)} className={preview.campaignName ? "text-h4 text-danger-text" : "text-h4"} />
          <p className="text-small text-muted">
            {preview.campaignName
              ? text.campaign.replace("{name}", preview.campaignName).replace("{percent}", String(preview.discountPercent ?? 0))
              : text.none}
          </p>
        </>
      ) : (
        <p className="text-small text-muted">{text.waiting}</p>
      )}
    </div>
  );
}
