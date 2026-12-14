import type { MediaUsage, MediaUsageSource } from "@/modules/media/ports/media-usage-source";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Where the social module references a media (BO-07 §5, "Utilisé par"): default share image, home gallery, publication source.
export class PrismaSocialMediaUsage implements MediaUsageSource {
  constructor(private readonly client: TransactionClient) {}

  async usagesOf(mediaIds: string[]): Promise<MediaUsage[]> {
    if (mediaIds.length === 0) return [];
    const wanted = new Set(mediaIds);
    const [settings, posts] = await Promise.all([
      this.client.shareSettings.findUnique({ where: { id: "default" } }),
      this.client.socialPost.findMany({ where: { sourceMediaId: { in: mediaIds } }, select: { id: true, title: true, sourceMediaId: true } }),
    ]);
    const usage = (mediaId: string, entityType: string, entityId: string, entityName: string, field: string): MediaUsage => ({
      mediaId,
      module: "social",
      entityType,
      entityId,
      entityName,
      field,
      href: "/admin/reseaux",
    });
    const fromSettings = settings
      ? [
          ...(settings.defaultImageId && wanted.has(settings.defaultImageId) ? [usage(settings.defaultImageId, "shareSettings", settings.id, "Partage", "defaultImage")] : []),
          ...settings.galleryIds.filter((id) => wanted.has(id)).map((id) => usage(id, "shareSettings", settings.id, "Suivez-nous", "gallery")),
        ]
      : [];
    const fromPosts = posts.flatMap((post) => (post.sourceMediaId ? [usage(post.sourceMediaId, "socialPost", post.id, post.title, "source")] : []));
    return [...fromSettings, ...fromPosts];
  }
}
