import type { ImageProcessor } from "../ports/image-processor";
import type { DetectedFile } from "./file-signature";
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
import { UnreadableMedia, UnsafeSvg } from "./media-errors";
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

// Everything stored for one revision of a media: the original and the files generated from it.
export async function buildMediaFiles(
  images: ImageProcessor,
  detected: DetectedFile,
  bytes: Uint8Array,
  focal: FocalPoint,
): Promise<BuiltMedia> {
  const original: BuiltFile = { fileName: originalFileName(detected.extension), bytes };

  if (detected.kind === "pdf") return { mime: detected.mime, width: null, height: null, formats: [], files: [original] };

  if (detected.kind === "svg") {
    const clean = sanitizeSvg(decodeUtf8(bytes));
    const size = svgDimensions(clean);
    const file = { fileName: original.fileName, bytes: new TextEncoder().encode(clean) };
    return { mime: detected.mime, width: size?.width ?? null, height: size?.height ?? null, formats: [], files: [file] };
  }

  const source = await images.inspect(bytes);
  if (source.width < 1 || source.height < 1) throw new UnreadableMedia();

  const formats: MediaFormat[] = [];
  const files: BuiltFile[] = [original];
  for (const width of RESPONSIVE_WIDTHS) {
    const rendered = await images.resizeToWebp(bytes, width);
    const format = { name: responsiveName(width), width: rendered.width, height: rendered.height, mime: WEBP };
    formats.push(format);
    files.push({ fileName: fileNameOf(format), bytes: rendered.bytes });
  }
  const card = await images.coverToWebp(bytes, OPEN_GRAPH_SIZE, focal);
  const openGraph = { name: OPEN_GRAPH_NAME, width: card.width, height: card.height, mime: WEBP };
  formats.push(openGraph);
  files.push({ fileName: fileNameOf(openGraph), bytes: card.bytes });

  return { mime: detected.mime, width: source.width, height: source.height, formats, files };
}
