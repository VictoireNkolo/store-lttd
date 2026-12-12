"use client";

import { useActionState } from "react";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";
import type { ProductColorMedia } from "../../ports/catalog-admin-queries";
import { setColorMediaAction, type ActionResult } from "../in/next/product-actions";

type ProductMediaEditorProps = {
  productId: string;
  colors: ProductColorMedia[];
  // Summaries of every image of the product, by media identifier.
  summaries: Record<string, MediaSummary>;
  readOnly: boolean;
};

function ColorPhotos({ productId, color, summaries, readOnly }: { productId: string; color: ProductColorMedia; summaries: Record<string, MediaSummary>; readOnly: boolean }) {
  const text = getMessages().admin.products;
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(setColorMediaAction, {});
  const initial = color.mediaIds.flatMap((id) => summaries[id] ?? []);

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-m border border-border bg-surface-2 p-4">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="colorId" value={color.colorId} />
      <MediaPicker name="mediaIds" label={color.name} initial={initial} folder="products" kind="image" readOnly={readOnly} />
      <div aria-live="polite">
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
        {state.ok ? <FormMessage tone="success">{text.photos.saved}</FormMessage> : null}
      </div>
      {readOnly ? null : (
        <Button type="submit" variant="outline" disabled={pending} className="self-start">
          {text.photos.save}
        </Button>
      )}
    </form>
  );
}

export function ProductMediaEditor({ productId, colors, summaries, readOnly }: ProductMediaEditorProps) {
  const text = getMessages().admin.products;
  if (colors.length === 0) return <p className="text-small text-muted">{text.photos.noColors}</p>;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-small text-muted">{text.photos.intro}</p>
      {colors.map((color) => (
        <ColorPhotos key={color.colorId} productId={productId} color={color} summaries={summaries} readOnly={readOnly} />
      ))}
    </div>
  );
}
