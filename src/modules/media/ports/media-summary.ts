import type { MediaFolder, MediaKind } from "../application/media";

// What the screens (and the media picker API) need to show a media: plain data, safe to send to the browser.
// Public type of the media module: the modules that let the team pick media (catalog, then pages…) receive it.
export type MediaSummary = {
  id: string;
  revision: number;
  kind: MediaKind;
  folder: MediaFolder;
  originalName: string;
  alt: string;
  sizeKb: number;
  width: number | null;
  height: number | null;
  // Smallest generated file, for thumbnails; null for a PDF.
  thumbnailUrl: string | null;
  // File to copy or to open: the largest generated size, the SVG or the PDF.
  url: string;
  // 1200 × 630 card for social sharing; images only.
  openGraphUrl: string | null;
  updatedAt: string;
};
