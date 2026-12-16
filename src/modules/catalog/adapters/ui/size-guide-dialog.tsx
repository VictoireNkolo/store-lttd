"use client";

import { X } from "lucide-react";
import { useId, useRef } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { useDialog } from "@/shared/ui/use-dialog";
import type { SizeGuide } from "../../application/storefront-types";
import { SizeGuideContent } from "./size-guide-content";

// Free text and measurements table of the product's size grid, opened from the modal (FO-04 §2).
export function SizeGuideDialog({ guide, html, onClose }: { guide: SizeGuide | null; html: string; onClose: () => void }) {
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
        <SizeGuideContent guide={guide} html={html} />
      </div>
    </div>
  );
}
