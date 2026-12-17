import type { ImageProcessor } from "../ports/image-processor";
import type { DetectedFile } from "./file-signature";
import { cropPixels, type CropArea } from "./crop-area";
import type { FocalPoint, MediaFormat } from "./media";
import {
  OPEN_GRAPH_NAME,
  OPEN_GRAPH_SIZE,
  RESPONSIVE_WIDTHS,
  WEBP,
  fileNameOf,
  originalFileName,
  responsiveName,
} from "./media-files";
import { InvalidCropArea, UnreadableMedia, UnsafeSvg } from "./media-errors";
import { sanitizeSvg, svgDimensions } from "./svg-sanitizer";

function decodeUtf8(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new UnsafeSvg();
  }
}

export type BuiltFile ={ fileName: string; bytes: Uint8Array };

export type BuiltMedia = {
  mime: string;
  width: number | null;
  height: number | null;
  formats: MediaFormat[];
  files: BuiltFile[];
};

// Below this, in pixels of the original, a cropped area gives no usable image.
export const MIN_CROP_PIXELS = 32;

// Everything stored for one revision of a media: the original, kept as it is, and the files generated from it (from the
// cropped area when there is one).
export async function buildMediaFiles(
  images: ImageProcessor,
  detected: DetectedFile,
  bytes: Uint8Array,
  focal: FocalPoint,
  crop: CropArea | null = null,
): Promise<BuiltMedia> {
  const original: BuiltFile = { fileName: originalFileName(detected.extension), bytes };

  if (detected.kind === "pdf") return { mime: detected.mime, width: null, height: null, formats: [], files: [original] };

  if (detected.kind === "svg") {
    const clean = sanitizeSvg(decodeUtf8(bytes));
    const size = svgDimensions(clean);
    const file = { fileName: original.fileName, bytes: new TextEncoder().encode(clean) };
    return { mime: detected.mime, width: size?.width ?? null, height: size?.height ?? null, formats: [], files: [file] };
  }

  const whole = await images.inspect(bytes);
  if (whole.width < 1 || whole.height < 1) throw new UnreadableMedia();
  const area = crop ? cropPixels(crop, whole) : null;
  if (area && (area.width < MIN_CROP_PIXELS || area.height < MIN_CROP_PIXELS)) throw new InvalidCropArea();
  const source = area ? await images.extract(bytes, area) : bytes;
  const size = area ? { width: area.width, height: area.height } : whole;

  const formats: MediaFormat[] = [];
  const files: BuiltFile[] = [original];
  for (const width of RESPONSIVE_WIDTHS) {
    const rendered = await images.resizeToWebp(source, width);
    const format = { name: responsiveName(width), width: rendered.width, height: rendered.height, mime: WEBP };
    formats.push(format);
    files.push({ fileName: fileNameOf(format), bytes: rendered.bytes });
  }
  const card = await images.coverToWebp(source, OPEN_GRAPH_SIZE, focal);
  const openGraph = { name: OPEN_GRAPH_NAME, width: card.width, height: card.height, mime: WEBP };
  formats.push(openGraph);
  files.push({ fileName: fileNameOf(openGraph), bytes: card.bytes });

  return { mime: detected.mime, width: size.width, height: size.height, formats, files };
}
