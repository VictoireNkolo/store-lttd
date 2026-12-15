import type { MediaUsage, MediaUsageSource } from "@/modules/media/ports/media-usage-source";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { collectMediaReferences } from "../../application/raw-media-references";

// Where the pages reference a media (BO-07 §5, "Utilisé par"): banner, share image and the images of the blocks,
// in the draft, in the published content and in the saved versions (a version can be restored as the draft).
// Trashed pages count too: they can be restored during 30 days. The stored JSON is read raw, without the current
// block schema: a content that the schema no longer accepts still protects its media. Pages are few: they are read
// whole instead of searching inside JSON.
export class PrismaPageMediaUsage implements MediaUsageSource {
  constructor(private readonly client: TransactionClient) {}

  async usagesOf(mediaIds: string[]): Promise<MediaUsage[]> {
    if (mediaIds.length === 0) return [];
    const wanted = new Set(mediaIds);
    const [rows, versions] = await Promise.all([this.client.page.findMany(), this.client.pageVersion.findMany({ select: { pageId: true, content: true } })]);
    const nameOf = new Map(rows.map((row) => [row.id, row.title]));

    const contents = [
      ...rows.flatMap((row) => [
        { pageId: row.id, versioned: false, content: { bannerId: row.bannerId, seoImageId: row.seoImageId, blocks: row.blocks } },
        ...(row.published ? [{ pageId: row.id, versioned: false, content: row.published }] : []),
      ]),
      ...versions.map((version) => ({ pageId: version.pageId, versioned: true, content: version.content })),
    ];

    const found = new Map<string, MediaUsage>();
    for (const { pageId, versioned, content } of contents) {
      for (const { id: mediaId, kind } of collectMediaReferences(content)) {
        if (!wanted.has(mediaId)) continue;
        // A saved version only says where it is; the draft and the published content say which element holds the media.
        const field = versioned ? "version" : kind;
        found.set(`${mediaId}|${pageId}|${field}`, { mediaId, module: "content", entityType: "page", entityId: pageId, entityName: nameOf.get(pageId) ?? "", field, href: `/admin/pages/${pageId}` });
      }
    }
    return [...found.values()];
  }
}
