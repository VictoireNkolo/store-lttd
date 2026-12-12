"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import type { MediaView } from "@/modules/media/ports/media-lookup";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "@/shared/ui/cn";

type ProductGalleryProps = { images: MediaView[]; productName: string; showThumbnails: boolean };

const SWIPE_DISTANCE = 40;

// Photos of the selected color (4:5): thumbnails, swipe on touch screens, zoom on click. The parent gives it a new
// `key` when the color changes, which replays the blur to sharp transition (A12).
export function ProductGallery({ images, productName, showThumbnails }: ProductGalleryProps) {
  const text = getMessages().product;
  const [index, setIndex] = useState(0);
  const [zoomOrigin, setZoomOrigin] = useState<string | null>(null);
  const pointerStart = useRef<number | null>(null);
  const swiped = useRef(false);
  const current = images[index] ?? images[0];

  const go = (delta: number) => {
    setZoomOrigin(null);
    setIndex((value) => (value + delta + images.length) % images.length);
  };

  function toggleZoom(event: MouseEvent<HTMLButtonElement>) {
    if (swiped.current) return;
    if (zoomOrigin) {
      setZoomOrigin(null);
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    setZoomOrigin(`${((event.clientX - box.left) / box.width) * 100}% ${((event.clientY - box.top) / box.height) * 100}%`);
  }

  function onPointerDown(event: PointerEvent) {
    pointerStart.current = event.clientX;
    swiped.current = false;
  }

  function onPointerUp(event: PointerEvent) {
    if (pointerStart.current === null || images.length < 2) return;
    const distance = event.clientX - pointerStart.current;
    pointerStart.current = null;
    if (Math.abs(distance) < SWIPE_DISTANCE) return;
    swiped.current = true;
    go(distance < 0 ? 1 : -1);
  }

  if (!current) return <div className="aspect-4-5 w-full rounded-s bg-surface-2" aria-hidden="true" />;

  return (
    <div className="gallery-swap flex flex-col gap-3" role="group" aria-label={text.gallery.replace("{name}", productName)}>
      <div className="relative aspect-4-5 w-full overflow-hidden rounded-s bg-surface-2">
        <button
          type="button"
          onClick={toggleZoom}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          aria-label={zoomOrigin ? text.zoomOut : text.zoomIn}
          className={cn("absolute inset-0 touch-pan-y", zoomOrigin ? "cursor-zoom-out" : "cursor-zoom-in")}
        >
          <span className={cn("block size-full transition-transform duration-300 ease-ltdd", zoomOrigin ? "scale-150" : undefined)} style={{ transformOrigin: zoomOrigin ?? "50% 50%" }}>
            <span className="relative block size-full">
              <MediaImage media={current} sizes="(min-width: 1024px) 40vw, 100vw" priority />
            </span>
          </span>
        </button>
        {images.length > 1 ? (
          <>
            <button type="button" onClick={() => go(-1)} aria-label={text.previous} className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-pill bg-bg text-text">
              <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label={text.next} className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-pill bg-bg text-text">
              <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
            </button>
            <p className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-pill bg-bg px-3 py-1 text-caption text-muted" aria-live="polite">
              {text.photo.replace("{index}", String(index + 1)).replace("{count}", String(images.length))}
            </p>
          </>
        ) : null}
      </div>
      {showThumbnails && images.length > 1 ? (
        <ul className="flex gap-2 overflow-x-auto">
          {images.map((image, position) => (
            <li key={image.id} className="shrink-0">
              <button
                type="button"
                onClick={() => {
                  setZoomOrigin(null);
                  setIndex(position);
                }}
                aria-label={text.photo.replace("{index}", String(position + 1)).replace("{count}", String(images.length))}
                aria-current={position === index}
                className={cn("relative block aspect-4-5 w-14 overflow-hidden rounded-s border-2", position === index ? "border-primary" : "border-border")}
              >
                <MediaImage media={image} sizes="56px" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
