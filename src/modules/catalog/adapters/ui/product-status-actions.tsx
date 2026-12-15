"use client";

import { useActionState } from "react";
import { useSuccessToast } from "@/shared/contexts/toast-context";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";
import type { ProductStatus } from "../../application/product";
import { changeProductStatusAction, type ActionResult } from "../in/next/product-actions";

const TRANSITIONS: Record<ProductStatus, ProductStatus[]> = {
  draft: ["published", "archived"],
  published: ["hidden", "archived"],
  hidden: ["published", "archived"],
  archived: ["draft"],
};

const LABEL_KEYS = { published: "publish", hidden: "hide", archived: "archive", draft: "backToDraft" } as const;

export function ProductStatusActions({ productId, status, primary = true }: { productId: string; status: ProductStatus; primary?: boolean }) {
  const text = getMessages().admin.products;
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(changeProductStatusAction, {});
  useSuccessToast(state);

  return (
    <div className="flex flex-col gap-3">
      <form action={formAction} className="flex flex-wrap gap-2">
        <input type="hidden" name="productId" value={productId} />
        {TRANSITIONS[status].map((target) => (
          <Button
            key={target}
            type="submit"
            name="status"
            value={target}
            disabled={pending}
            size="sm"
            variant={target === "published" && primary ? "primary" : "outline"}
          >
            {text[LABEL_KEYS[target]]}
          </Button>
        ))}
      </form>
      <div aria-live="polite">
        {state.error ? (
          <div className="flex flex-col gap-2">
            <FormMessage tone="error">{state.error}</FormMessage>
            {state.issues?.length ? (
              <ul className="list-inside list-disc text-small text-danger-text">
                {state.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
