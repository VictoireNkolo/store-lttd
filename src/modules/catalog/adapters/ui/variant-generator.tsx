"use client";

import { useActionState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";
import type { EditorOptions } from "../../ports/catalog-admin-queries";
import { generateVariantsAction, type ActionResult } from "../in/next/product-actions";

type VariantGeneratorProps = { productId: string; colors: EditorOptions["colors"]; selectedColorIds: string[] };

export function VariantGenerator({ productId, colors, selectedColorIds }: VariantGeneratorProps) {
  const text = getMessages().admin.products;
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(generateVariantsAction, {});

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="productId" value={productId} />
      <fieldset className="flex flex-col gap-1">
        <legend className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.fields.colors}</legend>
        <div className="flex flex-wrap gap-x-5">
          {colors.map((color) => (
            <label key={color.id} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-small">
              <input type="checkbox" name="colorIds" value={color.id} defaultChecked={selectedColorIds.includes(color.id)} className="size-5 accent-ltdd-jaune" />
              <span aria-hidden="true" className="size-4 rounded-pill border border-border" style={{ backgroundColor: color.hex }} />
              {color.name}
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" variant="outline" disabled={pending} className="self-start">
        {text.generateVariants}
      </Button>
      <div aria-live="polite">
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
        {state.ok ? <FormMessage tone="success">{state.ok}</FormMessage> : null}
      </div>
    </form>
  );
}
