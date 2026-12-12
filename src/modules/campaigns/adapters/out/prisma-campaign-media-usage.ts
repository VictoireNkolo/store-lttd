import type { MediaUsage, MediaUsageSource } from "@/modules/media/ports/media-usage-source";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Where a campaign references a media (BO-07 §5, "Utilisé par"): banners and sharing image.
// Deleted campaigns still count, like the catalog: restoring one must not find a missing banner.
export class PrismaCampaignMediaUsage implements MediaUsageSource {
  constructor(private readonly client: TransactionClient) {}

  async usagesOf(mediaIds: string[]): Promise<MediaUsage[]> {
    if (mediaIds.length === 0) return [];
    const wanted = new Set(mediaIds);
    const rows = await this.client.campaign.findMany({
      where: { OR: [{ bannerId: { in: mediaIds } }, { mobileBannerId: { in: mediaIds } }, { seoImageId: { in: mediaIds } }] },
      select: { id: true, name: true, bannerId: true, mobileBannerId: true, seoImageId: true },
    });
    return rows.flatMap((row) =>
      (
        [
          ["banner", row.bannerId],
          ["mobileBanner", row.mobileBannerId],
          ["seoImage", row.seoImageId],
        ] as const
      ).flatMap(([field, mediaId]) =>
        mediaId && wanted.has(mediaId)
          ? [{ mediaId, module: "campaigns", entityType: "campaign", entityId: row.id, entityName: row.name, field, href: `/admin/soldes/${row.id}` }]
          : [],
      ),
    );
  }
}
