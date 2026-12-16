import { isPrivateFolder, type FocalPoint, type Media, type MediaFolder, type MediaFormat } from "./media";

// Generated sizes and Open Graph card (stack/backend.md §1, docs/commun/01).
export const RESPONSIVE_WIDTHS = [480, 768, 1200, 1920] as const;
export const OPEN_GRAPH_SIZE = { width: 1200, height: 630 } as const;
export const WEBP = "image/webp";

export const OPEN_GRAPH_NAME = "og";
export const responsiveName = (width: number) => `w${width}`;

// Storage layout: <id>/<revision>/<file>. A new revision gets new keys, so a replaced file is never served from a cache.
export const fileNameOf = (format: Pick<MediaFormat, "name">) => `${format.name}.webp`;
export const originalFileName = (extension: string) => `original.${extension}`;
export const PRIVATE_KEY_PREFIX = "private/";
// Private folders are stored under their own prefix, which the storage routes to the private directory: the public
// route builds its keys without it, so a private file can never be reached through /medias.
export const storageKey = (id: string, revision: number, fileName: string, folder?: MediaFolder) =>
  `${folder && isPrivateFolder(folder) ? PRIVATE_KEY_PREFIX : ""}${id}/${revision}/${fileName}`;
export const publicUrl = (id: string, revision: number, fileName: string) => `/medias/${id}/${revision}/${fileName}`;

const EXTENSION_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "application/pdf": "pdf",
};

export const originalFileNameOf = (media: Pick<Media, "mime">) => originalFileName(EXTENSION_BY_MIME[media.mime] ?? "bin");

// Every stored file of the current revision of a media.
export function storageKeysOf(media: Pick<Media, "id" | "revision" | "mime" | "formats" | "folder">): string[] {
  const names = [originalFileNameOf(media), ...media.formats.map(fileNameOf)];
  return names.map((name) => storageKey(media.id, media.revision, name, media.folder));
}

const PUBLIC_FILE =/^(?:w(?:480|768|1200|1920)\.webp|og\.webp|original\.(?:svg|pdf))$/;

// Raster originals stay private (they may carry camera metadata such as GPS): only generated files, SVG and PDF are served.
export function isPublicFileName(fileName: string): boolean {
  return PUBLIC_FILE.test(fileName);
}

export function mimeOfPublicFile(fileName: string): string {
  if (fileName.endsWith(".webp")) return WEBP;
  return fileName.endsWith(".svg") ? "image/svg+xml" : "application/pdf";
}

// Best format to display at a given width: the smallest generated file that is wide enough.
export function bestFormatFor(media: Pick<Media, "formats">, width: number): MediaFormat | null {
  const responsive = media.formats.filter((format) => format.name !== OPEN_GRAPH_NAME).sort((a, b) => a.width - b.width);
  return responsive.find((format) => format.width >= width) ?? responsive.at(-1) ?? null;
}

export type CropWindow = { resizeWidth: number; resizeHeight: number; left: number; top: number };

// "Cover" crop of a source into a target ratio, centred on the focal point (percentages) and kept inside the picture.
export function cropWindow(source: { width: number; height: number }, target: { width: number; height: number }, focal: FocalPoint): CropWindow {
  const scale = Math.max(target.width / source.width, target.height / source.height);
  const resizeWidth = Math.max(target.width, Math.round(source.width * scale));
  const resizeHeight = Math.max(target.height, Math.round(source.height * scale));
  const clamp = (value: number, max: number) => Math.min(Math.max(Math.round(value), 0), max);
  return {
    resizeWidth,
    resizeHeight,
    left: clamp((resizeWidth * focal.x) / 100 - target.width / 2, resizeWidth - target.width),
    top: clamp((resizeHeight * focal.y) / 100 - target.height / 2, resizeHeight - target.height),
  };
}
