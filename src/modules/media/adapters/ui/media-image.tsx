"use client";

import { FileText } from "lucide-react";
import Image, { type ImageLoaderProps } from "next/image";
import { RESPONSIVE_WIDTHS } from "../../application/media-files";
import type { MediaSummary } from "../../ports/media-summary";
import { cn } from "@/shared/ui/cn";

type MediaImageProps = {
  media: Pick<MediaSummary, "id" | "revision" | "kind" | "alt">;
  // `sizes` attribute: how wide the image is displayed, so the browser picks the right generated file.
  sizes: string;
  fit?: "cover" | "contain";
  focal?: { x: number; y: number };
  priority?: boolean;
  className?: string;
};

// The server already generated every size: the loader points `next/image` at them instead of the optimizer.
function generatedSizeLoader({ src, width }: ImageLoaderProps): string {
  const target = RESPONSIVE_WIDTHS.find((candidate) => candidate >= width) ?? RESPONSIVE_WIDTHS[RESPONSIVE_WIDTHS.length - 1];
  return `${src}/w${target}.webp`;
}

// Fills its parent: the parent decides the box (aspect ratio, size) and clips it.
export function MediaImage({ media, sizes, fit = "cover", focal, priority, className }: MediaImageProps) {
  const base = `/medias/${media.id}/${media.revision}`;
  const style = { objectPosition: focal ? `${focal.x}% ${focal.y}%` : undefined };
  const classes = cn(fit === "cover" ? "object-cover" : "object-contain", className);

  if (media.kind === "pdf") {
    return (
      <span className={cn("grid size-full place-items-center bg-surface-2 text-muted", className)} role="img" aria-label={media.alt}>
        <FileText size={32} strokeWidth={2} aria-hidden="true" />
      </span>
    );
  }
  if (media.kind === "svg") {
    return <Image src={`${base}/original.svg`} alt={media.alt} fill unoptimized sizes={sizes} className={classes} style={style} priority={priority} />;
  }
  return <Image src={base} loader={generatedSizeLoader} alt={media.alt} fill sizes={sizes} className={classes} style={style} priority={priority} />;
}
