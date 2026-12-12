"use client";

import { useState, useTransition } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { inputClasses } from "@/shared/ui/text-field";
import { updateVariantStockAction } from "../in/next/product-actions";

// Quick stock update from the dashboard (BO-04 §3, permission `stock`): saved when the field is left.
export function StockQuickEdit({ productId, variantId, stock, label }: { productId: string; variantId: string; stock: number; label: string }) {
  const [value, setValue] = useState(String(stock));
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    const next = Number(value);
    if (!Number.isInteger(next) || next < 0 || next === stock) return;
    startTransition(async () => {
      const result = await updateVariantStockAction({ productId, variantId, stock: next, enabled: true });
      setMessage(result.error ? { tone: "error", text: result.error } : { tone: "ok", text: result.ok ?? getMessages().admin.common.saved });
    });
  }

  return (
    <div className="flex items-center gap-2">
      <input type="number" min={0} inputMode="numeric" aria-label={label} className={`${inputClasses} w-24`} value={value} disabled={pending} onChange={(event) => setValue(event.currentTarget.value)} onBlur={save} />
      <span aria-live="polite" className={message?.tone === "error" ? "text-caption text-danger-text" : "text-caption text-success"}>
        {message?.text ?? ""}
      </span>
    </div>
  );
}
