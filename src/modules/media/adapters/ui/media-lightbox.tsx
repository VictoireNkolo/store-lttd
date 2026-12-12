"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "@/shared/ui/cn";
import type { MediaSummary } from "../../ports/media-summary";
import { MediaImage } from "./media-image";

type MediaLightboxProps = {
  images: MediaSummary[];
  // Accessible name of the whole gallery.
  label: string;
  // Light dark filter over the thumbnails (rewards, commun/03 `RewardMedia`).
  tinted?: boolean;
  className?: string;
};

const SWIPE_DISTANCE = 50;

// Grid of thumbnails with a full-screen viewer (docs/front-office/07 §1): keyboard (arrows, Escape) and swipe.
export function MediaLightbox({ images, label, tinted = false, className }: MediaLightboxProps) {
  const text = getMessages().contentPages.storefront.lightbox;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const swipeStart = useRef<number | null>(null);
  const [current, setCurrent] = useState<number | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (current !== null && !dialog.open) dialog.showModal();
    if (current === null && dialog.open) dialog.close();
  }, [current]);

  function step(offset: number) {
    setCurrent((index) => (index === null ? index : (index + offset + images.length) % images.length));
  }

  function close() {
    setCurrent(null);
    openerRef.current?.focus();
  }

  const shown = current === null ? null : images[current];

  return (
    <>
      <ul aria-label={label} className={cn("grid grid-cols-2 gap-3 md:grid-cols-3", className)}>
        {images.map((image, index) => (
          <li key={image.id}>
            <button
              type="button"
              aria-label={text.open.replace("{alt}", image.alt)}
              onClick={(event) => {
                openerRef.current = event.currentTarget;
                setCurrent(index);
              }}
              className="relative block aspect-square w-full overflow-hidden rounded-m"
            >
              <MediaImage media={image} sizes="(min-width: 768px) 30vw, 45vw" />
              {tinted ? <span aria-hidden="true" className="absolute inset-0 bg-ltdd-noir/20" /> : null}
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialogRef}
        aria-label={label}
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") step(-1);
          if (event.key === "ArrowRight") step(1);
        }}
        onTouchStart={(event) => {
          swipeStart.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const start = swipeStart.current;
          const end = event.changedTouches[0]?.clientX;
          swipeStart.current = null;
          if (start === null || end === undefined || Math.abs(end - start) < SWIPE_DISTANCE) return;
          step(end < start ? 1 : -1);
        }}
        className="m-auto size-full max-h-screen max-w-container bg-ltdd-noir/95 p-0 text-text backdrop:bg-ltdd-noir/90"
      >
        {shown ? (
          <div className="relative flex h-full flex-col">
            <div className="relative min-h-0 flex-1">
              <MediaImage media={shown} sizes="100vw" fit="contain" priority />
            </div>
            <p className="px-4 py-2 text-center text-small" aria-live="polite">
              {text.position.replace("{current}", String((current ?? 0) + 1)).replace("{total}", String(images.length))} · {shown.alt}
            </p>
            <button type="button" onClick={close} aria-label={text.close} className="absolute right-2 top-2 grid size-11 place-items-center rounded-m bg-surface text-text">
              <X size={20} strokeWidth={2} aria-hidden="true" />
            </button>
            {images.length > 1 ? (
              <>
                <button type="button" onClick={() => step(-1)} aria-label={text.previous} className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-m bg-surface text-text">
                  <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => step(1)} aria-label={text.next} className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-m bg-surface text-text">
                  <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
