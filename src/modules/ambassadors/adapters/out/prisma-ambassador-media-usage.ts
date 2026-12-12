import type { MediaUsage, MediaUsageSource } from "@/modules/media/ports/media-usage-source";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Where the ambassadors reference a media (BO-07 §5, "Utilisé par"): portrait, gallery, share image and the consent document.
export class PrismaAmbassadorMediaUsage implements MediaUsageSource {
  constructor(private readonly client: TransactionClient) {}

  async usagesOf(mediaIds: string[]): Promise<MediaUsage[]> {
    if (mediaIds.length === 0) return [];
    const wanted = new Set(mediaIds);
    const rows = await this.client.ambassador.findMany({
      where: { OR: [{ portraitId: { in: mediaIds } }, { galleryIds: { hasSome: mediaIds } }, { seoImageId: { in: mediaIds } }, { consentDocumentId: { in: mediaIds } }] },
      select: { id: true, name: true, portraitId: true, galleryIds: true, seoImageId: true, consentDocumentId: true },
    });
    return rows.flatMap((row) => {
      const usage = (mediaId: string, field: string): MediaUsage => ({ mediaId, module: "ambassadors", entityType: "ambassador", entityId: row.id, entityName: row.name, field, href: "/admin/ambassadeurs" });
      return [
        ...(row.portraitId && wanted.has(row.portraitId) ? [usage(row.portraitId, "portrait")] : []),
        ...row.galleryIds.filter((id) => wanted.has(id)).map((id) => usage(id, "gallery")),
        ...(row.seoImageId && wanted.has(row.seoImageId) ? [usage(row.seoImageId, "seoImage")] : []),
        ...(row.consentDocumentId && wanted.has(row.consentDocumentId) ? [usage(row.consentDocumentId, "consentDocument")] : []),
      ];
    });
  }
}
