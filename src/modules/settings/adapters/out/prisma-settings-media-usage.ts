import type { MediaUsage, MediaUsageSource } from "@/modules/media/ports/media-usage-source";
import { getMessages } from "@/shared/i18n/messages";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

const SEO_GROUP = "seo";

// Where the settings reference a media (BO-07 §5, "Utilisé par"): the default share image of the SEO group.
export class PrismaSettingsMediaUsage implements MediaUsageSource {
  constructor(private readonly client: TransactionClient) {}

  async usagesOf(mediaIds: string[]): Promise<MediaUsage[]> {
    if (mediaIds.length === 0) return [];
    const row = await this.client.setting.findUnique({ where: { key: SEO_GROUP } });
    const imageId = (row?.value as { defaultImageId?: unknown } | null)?.defaultImageId;
    if (typeof imageId !== "string" || !mediaIds.includes(imageId)) return [];
    return [
      {
        mediaId: imageId,
        module: "seo",
        entityType: "setting",
        entityId: SEO_GROUP,
        entityName: getMessages().seo.admin.title,
        field: "defaultImage",
        href: "/admin/parametres?onglet=referencement",
      },
    ];
  }
}
