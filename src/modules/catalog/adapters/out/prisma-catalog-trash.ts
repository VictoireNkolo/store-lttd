import type { CampaignCatalogReferences } from "@/modules/campaigns/ports/catalog-references";
import { uniqueIds, type TrashPurge, type TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Purge of the catalog trash (BO-03.4), leaves first: products (their variants, colors and suggestions go with
// them), then series, categories, brands and category types. An item that a live one still depends on stays in
// the trash and is retried at the next run: a category tree is emptied one level per run. Each level reads the
// rows (and their media) and deletes exactly those rows. The purged products, variants, series, categories and brands
// then leave the campaigns that named them (BO-05 §7), in the same transaction.
export class PrismaCatalogTrash implements TrashSource {
  readonly name = "catalog";

  constructor(
    private readonly client: TransactionClient,
    private readonly campaigns: CampaignCatalogReferences,
  ) {}

  async purgeDeletedBefore(cutoff: Date): Promise<TrashPurge> {
    const trashed = { deletedAt: { lt: cutoff } };
    const mediaIds: string[] = [];
    const purgedIds: string[] = [];
    let purged = 0;

    const products = await this.client.product.findMany({
      where: trashed,
      select: { id: true, seoImageId: true, colors: { select: { mediaIds: true } }, variants: { select: { id: true } } },
    });
    purgedIds.push(...products.flatMap((row) => [row.id, ...row.variants.map((variant) => variant.id)]));
    mediaIds.push(...products.flatMap((row) => uniqueIds(row.seoImageId, ...row.colors.map((color) => color.mediaIds))));
    purged += (await this.client.product.deleteMany({ where: { id: { in: products.map((row) => row.id) } } })).count;

    const series = await this.client.series.findMany({ where: { ...trashed, products: { none: {} } }, select: { id: true, visualId: true, seoImageId: true } });
    purgedIds.push(...series.map((row) => row.id));
    mediaIds.push(...series.flatMap((row) => uniqueIds(row.visualId, row.seoImageId)));
    purged += (await this.client.series.deleteMany({ where: { id: { in: series.map((row) => row.id) } } })).count;

    const categories = await this.client.category.findMany({
      where: { ...trashed, products: { none: {} }, children: { none: {} } },
      select: { id: true, imageId: true, bannerId: true, seoImageId: true },
    });
    purgedIds.push(...categories.map((row) => row.id));
    mediaIds.push(...categories.flatMap((row) => uniqueIds(row.imageId, row.bannerId, row.seoImageId)));
    purged += (await this.client.category.deleteMany({ where: { id: { in: categories.map((row) => row.id) } } })).count;

    const brands = await this.client.brand.findMany({
      where: { ...trashed, products: { none: {} }, series: { none: {} } },
      select: { id: true, logoDarkId: true, logoLightId: true, bannerId: true, seoImageId: true },
    });
    purgedIds.push(...brands.map((row) => row.id));
    mediaIds.push(...brands.flatMap((row) => uniqueIds(row.logoDarkId, row.logoLightId, row.bannerId, row.seoImageId)));
    purged += (await this.client.brand.deleteMany({ where: { id: { in: brands.map((row) => row.id) } } })).count;

    purged += (await this.client.categoryType.deleteMany({ where: { ...trashed, categories: { none: {} } } })).count;
    const { cleanedCampaigns } = purgedIds.length > 0 ? await this.campaigns.removeDeletedItems({ itemIds: purgedIds, actorId: null }) : { cleanedCampaigns: 0 };
    return { purged, mediaIds: uniqueIds(mediaIds), cleaned: { campaignsCleaned: cleanedCampaigns } };
  }
}
