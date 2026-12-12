import type { MediaSummary } from "./media-summary";

// What the storefront needs to draw a media: serializable, nothing private.
export type MediaView = Pick<MediaSummary, "id" | "revision" | "kind" | "alt" | "width" | "height" | "openGraphUrl">;

// Public port of the media module for the modules that render the media they reference (catalog, content…).
export interface MediaLookup {
  // Views in the order of the requested identifiers; unknown identifiers are skipped.
  viewsOf(ids: readonly string[]): Promise<MediaView[]>;
}
