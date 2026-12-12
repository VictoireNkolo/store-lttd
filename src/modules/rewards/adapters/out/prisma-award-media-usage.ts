import type { MediaUsage, MediaUsageSource } from "@/modules/media/ports/media-usage-source";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Where the awards reference a media (BO-07 §5, "Utilisé par"): photo, trophy, certificate, ceremony photos, share image.
export class PrismaAwardMediaUsage implements MediaUsageSource {
  constructor(private readonly client: TransactionClient) {}

  async usagesOf(mediaIds: string[]): Promise<MediaUsage[]> {
    if (mediaIds.length === 0) return [];
    const wanted = new Set(mediaIds);
    const rows = await this.client.award.findMany({
      where: { OR: [{ photoId: { in: mediaIds } }, { trophyPhotoId: { in: mediaIds } }, { certificateId: { in: mediaIds } }, { ceremonyPhotoIds: { hasSome: mediaIds } }, { seoImageId: { in: mediaIds } }] },
      select: { id: true, name: true, photoId: true, trophyPhotoId: true, certificateId: true, ceremonyPhotoIds: true, seoImageId: true },
    });
    return rows.flatMap((row) => {
      const usage = (mediaId: string, field: string): MediaUsage => ({ mediaId, module: "rewards", entityType: "award", entityId: row.id, entityName: row.name, field, href: "/admin/rewards" });
      const single = (id: string | null, field: string) => (id && wanted.has(id) ? [usage(id, field)] : []);
      return [
        ...single(row.photoId, "photo"),
        ...single(row.trophyPhotoId, "trophyPhoto"),
        ...single(row.certificateId, "certificate"),
        ...row.ceremonyPhotoIds.filter((id) => wanted.has(id)).map((id) => usage(id, "ceremonyPhoto")),
        ...single(row.seoImageId, "seoImage"),
      ];
    });
  }
}
