import { uniqueIds, type TrashPurge, type TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { mediaIdsOfContent } from "../../application/page-blocks";
import { parseContent, toDomain } from "./prisma-page-repository";

// Trashed pages are deleted with their publication versions (cascade). Their media are those of the draft, of the
// published content and of every saved version.
export class PrismaPageTrash implements TrashSource {
  readonly name = "pages";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<TrashPurge> {
    const rows = await this.client.page.findMany({ where: { deletedAt: { lt: cutoff } }, include: { versions: { select: { content: true } } } });
    const mediaIds = rows.flatMap((row) => {
      const page = toDomain(row);
      return [...mediaIdsOfContent(page.draft), ...(page.published ? mediaIdsOfContent(page.published) : []), ...row.versions.flatMap((version) => mediaIdsOfContent(parseContent(version.content)))];
    });
    const { count } = await this.client.page.deleteMany({ where: { id: { in: rows.map((row) => row.id) } } });
    return { purged: count, mediaIds: uniqueIds(mediaIds) };
  }
}
