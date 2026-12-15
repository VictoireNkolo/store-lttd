import type { MediaUsage, MediaUsageSource } from "@/modules/media/ports/media-usage-source";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { mediaIdsOfContent } from "../../application/page-blocks";
import { parseContent, toDomain } from "./prisma-page-repository";

// Where the pages reference a media (BO-07 §5, "Utilisé par"): banner, share image and the images of the blocks,
// in the draft, in the published content and in the saved versions (a version can be restored as the draft).
// Trashed pages count too: they can be restored during 30 days. Pages are few: they are read whole instead of
// searching inside JSON.
export class PrismaPageMediaUsage implements MediaUsageSource {
  constructor(private readonly client: TransactionClient) {}

  async usagesOf(mediaIds: string[]): Promise<MediaUsage[]> {
    if (mediaIds.length === 0) return [];
    const wanted = new Set(mediaIds);
    const [rows, versions] = await Promise.all([this.client.page.findMany(), this.client.pageVersion.findMany({ select: { pageId: true, content: true } })]);
    const pages = rows.map(toDomain);
    const nameOf = new Map(pages.map((page) => [page.id, page.draft.title]));

    const contents = [
      ...pages.flatMap((page) => [{ pageId: page.id, field: "draft", content: page.draft }, ...(page.published ? [{ pageId: page.id, field: "published", content: page.published }] : [])]),
      ...versions.map((version) => ({ pageId: version.pageId, field: "version", content: parseContent(version.content) })),
    ];

    const found = new Map<string, MediaUsage>();
    for (const { pageId, field, content } of contents) {
      for (const mediaId of mediaIdsOfContent(content)) {
        if (!wanted.has(mediaId)) continue;
        found.set(`${mediaId}|${pageId}|${field}`, { mediaId, module: "content", entityType: "page", entityId: pageId, entityName: nameOf.get(pageId) ?? "", field, href: `/admin/pages/${pageId}` });
      }
    }
    return [...found.values()];
  }
}
