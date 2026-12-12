"use client";

import { X } from "lucide-react";
import { useId, useRef } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { useDialog } from "@/shared/ui/use-dialog";
import type { SizeGuide } from "../../application/storefront-types";

// Measurements table of the product's size grid, opened from the modal (FO-04 §2).
export function SizeGuideDialog({ guide, onClose }: { guide: SizeGuide; onClose: () => void }) {
  const text = getMessages().product;
  const titleId = useId();
  const container = useRef<HTMLDivElement>(null);
  useDialog(container, onClose);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-bg opacity-80" onClick={onClose} aria-hidden="true" />
      <div ref={container} role="dialog" aria-modal="true" aria-labelledby={titleId} className="relative flex max-h-full w-full max-w-3xl flex-col gap-4 overflow-y-auto rounded-m border border-border bg-surface p-5 shadow-3">
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="font-display text-h2 uppercase leading-tight">
            {text.sizeGuideTitle}
          </h2>
          <button type="button" onClick={onClose} aria-label={text.close} className="grid size-11 shrink-0 place-items-center rounded-pill hover:bg-surface-2">
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-small">
            <thead>
              <tr>
                <th scope="col" className="p-2 text-left font-heading text-caption uppercase tracking-widest text-muted">
                  {text.sizeGuideSize}
                </th>
                {guide.columns.map((column) => (
                  <th key={column} scope="col" className="p-2 text-center font-heading text-caption uppercase tracking-widest text-muted">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {guide.rows.map((row) => (
                <tr key={row.label} className="border-t border-border">
                  <th scope="row" className="p-2 text-left font-body font-semibold">
                    {row.label}
                  </th>
                  {row.values.map((value, position) => (
                    <td key={`${row.label}-${position}`} className="p-2 text-center tabular-nums">
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
