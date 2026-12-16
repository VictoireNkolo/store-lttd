import type { MediaListFilter, MediaPage, MediaRepository } from "../ports/media-repository";
import type { MediaUsage, MediaUsageSource } from "../ports/media-usage-source";
import { MediaNotFound } from "./media-errors";
import { collectUsages } from "./media-admin";
import { isPrivateFolder, type Media } from "./media";
import { toSummary } from "./media-summary";
import type { MediaSummary } from "../ports/media-summary";

export type MediaListItem = { media: Media; usageCount: number };
export type MediaDetail = { media: Media; usages: MediaUsage[] };

// Reading side of the media library. Usages come from the modules that reference media, through their ports.
export class MediaLibrary {
  constructor(
    private readonly repository: MediaRepository,
    private readonly usageSources: MediaUsageSource[],
  ) {}

  async list(filter: MediaListFilter): Promise<Omit<MediaPage, "items"> & { items: MediaListItem[] }> {
    const page = await this.repository.list(filter);
    const usages = await collectUsages(this.usageSources, page.items.map((media) => media.id));
    const counts = new Map<string, number>();
    for (const usage of usages) counts.set(usage.mediaId, (counts.get(usage.mediaId) ?? 0) + 1);
    return { ...page, items: page.items.map((media) => ({ media, usageCount: counts.get(media.id) ?? 0 })) };
  }

  // Summaries in the order of the requested identifiers; unknown identifiers are skipped.
  async summaries(ids: string[]): Promise<MediaSummary[]> {
    if (ids.length === 0) return [];
    // A private document is never described to the pages that draw media.
    const found = new Map((await this.repository.findByIds(ids)).filter((media) => !isPrivateFolder(media.folder)).map((media) => [media.id, media]));
    return ids.flatMap((id) => {
      const media = found.get(id);
      return media ? [toSummary(media)] : [];
    });
  }

  async detail(id: string): Promise<MediaDetail> {
    const media = await this.repository.findById(id);
    if (!media || isPrivateFolder(media.folder)) throw new MediaNotFound();
    return { media, usages: await collectUsages(this.usageSources, [id]) };
  }
}
