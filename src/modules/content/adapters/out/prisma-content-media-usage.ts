import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { MediaUsage, MediaUsageSource } from "@/modules/media/ports/media-usage-source";

const MODULE = "content";
const HOME_SCREEN = "/admin/accueil";

// Where the home page references a media (BO-07 §5, "Utilisé par"). Implements the public port of the media module.
export class PrismaContentMediaUsage implements MediaUsageSource {
  constructor(private readonly client: TransactionClient) {}

  async usagesOf(mediaIds: string[]): Promise<MediaUsage[]> {
    if (mediaIds.length === 0) return [];
    const wanted = new Set(mediaIds);
    const only = (candidates: (string | null)[]) => candidates.filter((id): id is string => id !== null && wanted.has(id));
    const usage = (mediaId: string, entityType: string, entityId: string, entityName: string, field: string, tab: string): MediaUsage => ({
      mediaId,
      module: MODULE,
      entityType,
      entityId,
      entityName,
      field,
      href: `${HOME_SCREEN}?onglet=${tab}`,
    });

    const [slides, banners, animations] = await Promise.all([
      this.client.heroSlide.findMany({
        where: { OR: [{ imageId: { in: mediaIds } }, { mobileImageId: { in: mediaIds } }] },
        select: { id: true, title: true, imageId: true, mobileImageId: true },
      }),
      this.client.banner.findMany({
        where: { OR: [{ imageId: { in: mediaIds } }, { mobileImageId: { in: mediaIds } }] },
        select: { id: true, name: true, imageId: true, mobileImageId: true },
      }),
      this.client.homeSetting.findUnique({ where: { key: "animations" } }),
    ]);
    const introLogo = (animations?.value as { introLogoMediaId?: string | null } | null)?.introLogoMediaId ?? null;

    return [
      ...slides.flatMap((slide) => [
        ...only([slide.imageId]).map((id) => usage(id, "heroSlide", slide.id, slide.title || slide.id, "image", "slides")),
        ...only([slide.mobileImageId]).map((id) => usage(id, "heroSlide", slide.id, slide.title || slide.id, "mobileImage", "slides")),
      ]),
      ...banners.flatMap((banner) => [
        ...only([banner.imageId]).map((id) => usage(id, "banner", banner.id, banner.name, "image", "bannieres")),
        ...only([banner.mobileImageId]).map((id) => usage(id, "banner", banner.id, banner.name, "mobileImage", "bannieres")),
      ]),
      ...only([introLogo]).map((id) => usage(id, "homeSettings", "animations", "Animations", "introLogo", "animations")),
    ];
  }
}
