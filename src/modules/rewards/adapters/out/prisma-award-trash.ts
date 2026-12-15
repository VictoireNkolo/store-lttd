import { uniqueIds, type TrashPurge, type TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

export class PrismaAwardTrash implements TrashSource {
  readonly name = "rewards";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<TrashPurge> {
    const rows = await this.client.award.findMany({
      where: { deletedAt: { lt: cutoff } },
      select: { id: true, photoId: true, trophyPhotoId: true, certificateId: true, ceremonyPhotoIds: true, seoImageId: true },
    });
    const { count } = await this.client.award.deleteMany({ where: { id: { in: rows.map((row) => row.id) } } });
    return { purged: count, mediaIds: uniqueIds(rows.flatMap((row) => uniqueIds(row.photoId, row.trophyPhotoId, row.certificateId, row.ceremonyPhotoIds, row.seoImageId))) };
  }
}
