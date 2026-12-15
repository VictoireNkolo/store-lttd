import { uniqueIds, type TrashPurge, type TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { collectMediaReferences } from "../../application/raw-media-references";

// Trashed pages are deleted with their publication versions (cascade). Their media are those of the draft, of the
// published content and of every saved version, read from the raw JSON (no schema: nothing is lost if it changed).
export class PrismaPageTrash implements TrashSource {
  readonly name = "pages";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<TrashPurge> {
    const rows = await this.client.page.findMany({ where: { deletedAt: { lt: cutoff } }, include: { versions: { select: { content: true } } } });
    const mediaIds = rows.flatMap((row) =>
      [{ bannerId: row.bannerId, seoImageId: row.seoImageId, blocks: row.blocks }, row.published, ...row.versions.map((version) => version.content)].flatMap((content) => collectMediaReferences(content).map((reference) => reference.id)),
    );
    const { count } = await this.client.page.deleteMany({ where: { id: { in: rows.map((row) => row.id) } } });
    return { purged: count, mediaIds: uniqueIds(mediaIds) };
  }
}
