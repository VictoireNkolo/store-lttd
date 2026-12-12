import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import type { MediaView } from "@/modules/media/ports/media-lookup";
import { cn } from "@/shared/ui/cn";

type SeriesVisualProps = { visual: MediaView | null; background: "light" | "dark"; sizes: string; floating?: boolean; priority?: boolean };

// The visual of a series, shown intact on a neutral background (light or dark, chosen in the admin).
// The background is neutral for the pattern whichever the theme of the site is: it uses the charter swatches.
export function SeriesVisual({ visual, background, sizes, floating, priority }: SeriesVisualProps) {
  return (
    <div className={cn("relative aspect-4-5 w-full overflow-hidden", background === "light" ? "bg-ltdd-blanc" : "bg-ltdd-noir")}>
      {visual ? (
        <div className={cn("absolute inset-5", floating ? "series-float" : undefined)}>
          <MediaImage media={visual} sizes={sizes} fit="contain" priority={priority} />
        </div>
      ) : null}
    </div>
  );
}
