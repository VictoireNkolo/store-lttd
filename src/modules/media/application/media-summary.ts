import type { MediaSummary } from "../ports/media-summary";
import { kindOf, type Media } from "./media";
import { fileNameOf, originalFileNameOf, publicUrl } from "./media-files";

export function toSummary(media: Media): MediaSummary {
  const kind = kindOf(media);
  const named = (name: string) => publicUrl(media.id, media.revision, name);
  const sizes = media.formats.filter((format) => format.name !== "og").sort((a, b) => a.width - b.width);
  const smallest = sizes[0];
  const largest = sizes.at(-1);
  const original = named(originalFileNameOf(media));

  return {
    id: media.id,
    revision: media.revision,
    kind,
    folder: media.folder,
    originalName: media.originalName,
    alt: media.alt,
    sizeKb: media.sizeKb,
    width: media.width,
    height: media.height,
    thumbnailUrl: kind === "pdf" ? null : smallest ? named(fileNameOf(smallest)) : original,
    url: kind === "image" && largest ? named(fileNameOf(largest)) : original,
    openGraphUrl: kind === "image" && media.formats.some((format) => format.name === "og") ? named("og.webp") : null,
    updatedAt: media.updatedAt.toISOString(),
  };
}
