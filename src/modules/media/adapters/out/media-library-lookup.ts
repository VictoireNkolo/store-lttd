import type { MediaLibrary } from "../../application/media-library";
import type { MediaLookup, MediaView } from "../../ports/media-lookup";

// Serves the media views of the storefront from the media library.
export class MediaLibraryLookup implements MediaLookup {
  constructor(private readonly library: Pick<MediaLibrary, "summaries">) {}

  async viewsOf(ids: readonly string[]): Promise<MediaView[]> {
    const unique = [...new Set(ids)];
    const summaries = await this.library.summaries(unique);
    const byId = new Map(summaries.map((summary) => [summary.id, summary]));
    return ids.flatMap((id) => {
      const summary = byId.get(id);
      if (!summary) return [];
      return [{ id: summary.id, revision: summary.revision, kind: summary.kind, alt: summary.alt, width: summary.width, height: summary.height, openGraphUrl: summary.openGraphUrl }];
    });
  }
}
