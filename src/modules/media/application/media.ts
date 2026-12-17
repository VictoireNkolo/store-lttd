import type { CropArea } from "./crop-area";

// Folders of the library, listed and served publicly.
export const MEDIA_FOLDERS = ["products", "series", "brand", "partners", "pages", "other"] as const;
// Private folders (decision of 16 Dec 2026): files kept outside the served directory, never listed, never offered
// by a picker, downloadable by the administration only. "consents" holds the image-rights PDFs of the ambassadors.
export const PRIVATE_MEDIA_FOLDERS = ["consents"] as const;
export type PublicMediaFolder = (typeof MEDIA_FOLDERS)[number];
export type PrivateMediaFolder = (typeof PRIVATE_MEDIA_FOLDERS)[number];
export type MediaFolder = PublicMediaFolder | PrivateMediaFolder;

export function isPrivateFolder(folder: MediaFolder): folder is PrivateMediaFolder {
  return (PRIVATE_MEDIA_FOLDERS as readonly string[]).includes(folder);
}

export type MediaKind = "image" | "svg" | "pdf";

// What a logo field accepts (BO-07 §5): a raster image or a sanitized SVG, never a PDF.
export const LOGO_KINDS: readonly MediaKind[] = ["image", "svg"];

// A file generated from the original (resized WebP or Open Graph card).
export type MediaFormat = { name: string; width: number; height: number; mime: string };

export type FocalPoint = { x: number; y: number };

export type Media = {
  id: string;
  revision: number;
  originalName: string;
  folder: MediaFolder;
  mime: string;
  sizeKb: number;
  width: number | null;
  height: number | null;
  alt: string;
  focal: FocalPoint;
  // Manual crop (decision of 17 Dec 2026): the generated files come from this area of the original, which is kept.
  crop: CropArea | null;
  formats: MediaFormat[];
  createdAt: Date;
  updatedAt: Date;
};

export const KIND_BY_MIME: Record<string, MediaKind> = {
  "image/jpeg": "image",
  "image/png": "image",
  "image/webp": "image",
  "image/svg+xml": "svg",
  "application/pdf": "pdf",
};

export function kindOf(media: Pick<Media, "mime">): MediaKind {
  return KIND_BY_MIME[media.mime] ?? "image";
}

export const MAX_ALT_LENGTH = 200;
