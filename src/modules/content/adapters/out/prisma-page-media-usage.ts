import type { MediaUsage, MediaUsageSource } from "@/modules/media/ports/media-usage-source";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { mediaIdsOfBlocks } from "../../application/page-blocks";
import { toDomain } from "./prisma-page-repository";

// Where the pages reference a media (BO-07 §5, "Utilisé par"): banner, share image and the images of the blocks,
// in the draft and in the published content. Trashed pages count too: they can be restored during 30 days. Pages are few:
// they are read whole instead of searching inside JSON.
export class PrismaPageMediaUsage implements MediaUsageSource {
  constructor(private readonly client: TransactionClient) {}

  async usagesOf(mediaIds: string[]): Promise<MediaUsage[]> {
    if (mediaIds.length === 0) return [];
    const wanted = new Set(mediaIds);
    const pages = (await this.client.page.findMany()).map(toDomain);

    return pages.flatMap((page) => {
      const found = new Map<string, Set<string>>();
      const add = (id: string | null | undefined, field: string) => {
        if (id && wanted.has(id)) found.set(id, (found.get(id) ?? new Set()).add(field));
      };
      for (const content of [page.draft, page.published]) {
        if (!content) continue;
        add(content.bannerId, "banner");
        add(content.seoImageId, "seoImage");
        for (const id of mediaIdsOfBlocks(content.blocks)) add(id, "block");
      }
      return [...found].flatMap(([mediaId, fields]) =>
        [...fields].map((field): MediaUsage => ({ mediaId, module: "content", entityType: "page", entityId: page.id, entityName: page.draft.title, field, href: `/admin/pages/${page.id}` })),
      );
    });
  }
}
