import { uniqueIds, type TrashPurge, type TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// The portrait, the gallery and the private consent document are media: they are cleaned up with the other
// media once nothing references them.
export class PrismaAmbassadorTrash implements TrashSource {
  readonly name = "ambassadors";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<TrashPurge> {
    const rows = await this.client.ambassador.findMany({
      where: { deletedAt: { lt: cutoff } },
      select: { id: true, portraitId: true, galleryIds: true, consentDocumentId: true, seoImageId: true },
    });
    const { count } = await this.client.ambassador.deleteMany({ where: { id: { in: rows.map((row) => row.id) } } });
    return { purged: count, mediaIds: uniqueIds(rows.flatMap((row) => uniqueIds(row.portraitId, row.galleryIds, row.consentDocumentId, row.seoImageId))) };
  }
}
