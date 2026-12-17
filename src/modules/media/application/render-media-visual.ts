import type { ImageProcessor } from "../ports/image-processor";
import type { MediaVisuals } from "../ports/media-visuals";
import type { MediaRepository } from "../ports/media-repository";
import type { Storage } from "../ports/storage";
import { cropPixels } from "./crop-area";
import { kindOf } from "./media";
import { bestFormatFor, fileNameOf, originalFileNameOf, storageKey } from "./media-files";

type Dependencies = { repository: Pick<MediaRepository, "findById">; storage: Storage; images: ImageProcessor };

function baseName(originalName: string): string {
  const stem = originalName.replace(/\.[^.]+$/, "");
  const slug = stem.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug || "visuel";
}

export class RenderMediaVisual implements MediaVisuals {
  constructor(private readonly deps: Dependencies) {}

  async renderFromDerivative(mediaId: string, size: { width: number; height: number }): Promise<{ bytes: Uint8Array } | null> {
    const media = await this.deps.repository.findById(mediaId);
    if (!media || kindOf(media) !== "image") return null;
    const format = bestFormatFor(media, 1200);
    if (!format) return null;
    const source = await this.deps.storage.get(storageKey(media.id, media.revision, fileNameOf(format), media.folder));
    if (!source) return null;
    return { bytes: (await this.deps.images.coverToJpeg(source, size, media.focal)).bytes };
  }

  async render(mediaId: string, size: { width: number; height: number }): Promise<{ bytes: Uint8Array; fileName: string } | null> {
    const media = await this.deps.repository.findById(mediaId);
    if (!media || kindOf(media) !== "image") return null;
    const original = await this.deps.storage.get(storageKey(media.id, media.revision, originalFileNameOf(media), media.folder));
    if (!original) return null;
    const source = media.crop ? await this.deps.images.extract(original, cropPixels(media.crop, await this.deps.images.inspect(original))) : original;
    const rendered = await this.deps.images.coverToJpeg(source, size, media.focal);
    return { bytes: rendered.bytes, fileName: `${baseName(media.originalName)}-${size.width}x${size.height}.jpg` };
  }
}
