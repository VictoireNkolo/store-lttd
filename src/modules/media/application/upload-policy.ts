import { EmptyUpload, MediaTooLarge, UnsupportedMediaType, UnsupportedMediaTypeForFolder } from "./media-errors";
import { detectFileType, type DetectedFile } from "./file-signature";
import type { MediaFolder, MediaKind } from "./media";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

// Allowed kinds per folder (BO-07 §5): SVG for logos, PDF for certificates (folder "other").
const KINDS_BY_FOLDER: Record<MediaFolder, MediaKind[]> = {
  products: ["image"],
  series: ["image"],
  pages: ["image"],
  brand: ["image", "svg"],
  partners: ["image", "svg"],
  other: ["image", "svg", "pdf"],
};

export function allowedKinds(folder: MediaFolder): MediaKind[] {
  return KINDS_BY_FOLDER[folder];
}

// Size first (cheap), then the real type, then the folder rule.
export function checkUpload(bytes: Uint8Array, folder: MediaFolder): DetectedFile {
  if (bytes.length === 0) throw new EmptyUpload();
  if (bytes.length > MAX_UPLOAD_BYTES) throw new MediaTooLarge(MAX_UPLOAD_BYTES);
  const detected = detectFileType(bytes);
  if (!detected) throw new UnsupportedMediaType();
  if (!KINDS_BY_FOLDER[folder].includes(detected.kind)) throw new UnsupportedMediaTypeForFolder(folder);
  return detected;
}

// Name kept for display only: the stored file is renamed by the server (no path, no control characters).
export function displayName(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? "";
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return (cleaned || "fichier").slice(0, 120);
}
