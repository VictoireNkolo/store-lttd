import type { ImageProcessor } from "../ports/image-processor";
import type { MediaVisuals } from "../ports/media-visuals";
import type { MediaRepository } from "../ports/media-repository";
import type { Storage } from "../ports/storage";
import { kindOf } from "./media";
import { originalFileNameOf, storageKey } from "./media-files";

type Dependencies = { repository: Pick<MediaRepository, "findById">; storage: Storage; images: ImageProcessor };

function baseName(originalName: string): string {
  const stem = originalName.replace(/\.[^.]+$/, "");
  const slug = stem.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug || "visuel";
}

export class RenderMediaVisual implements MediaVisuals {
  constructor(private readonly deps: Dependencies) {}

  async render(mediaId: string, size: { width: number; height: number }): Promise<{ bytes: Uint8Array; fileName: string } | null> {
    const media = await this.deps.repository.findById(mediaId);
    if (!media || kindOf(media) !== "image") return null;
    const original = await this.deps.storage.get(storageKey(media.id, media.revision, originalFileNameOf(media), media.folder));
    if (!original) return null;
    const rendered = await this.deps.images.coverToJpeg(original, size, media.focal);
    return { bytes: rendered.bytes, fileName: `${baseName(media.originalName)}-${size.width}x${size.height}.jpg` };
  }
}
