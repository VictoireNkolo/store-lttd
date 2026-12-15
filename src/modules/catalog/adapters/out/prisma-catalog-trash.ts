import { uniqueIds, type TrashPurge, type TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Purge of the catalog trash (BO-03.4), leaves first: products (their variants, colors and suggestions go with
// them), then series, categories, brands and category types. An item that a live one still depends on stays in
// the trash and is retried at the next run: a category tree is emptied one level per run. Each level reads the
// rows (and their media) and deletes exactly those rows.
export class PrismaCatalogTrash implements TrashSource {
  readonly name = "catalog";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<TrashPurge> {
    const trashed = { deletedAt: { lt: cutoff } };
    const mediaIds: string[] = [];
    let purged = 0;

    const products = await this.client.product.findMany({ where: trashed, select: { id: true, seoImageId: true, colors: { select: { mediaIds: true } } } });
    mediaIds.push(...products.flatMap((row) => uniqueIds(row.seoImageId, ...row.colors.map((color) => color.mediaIds))));
    purged += (await this.client.product.deleteMany({ where: { id: { in: products.map((row) => row.id) } } })).count;

    const series = await this.client.series.findMany({ where: { ...trashed, products: { none: {} } }, select: { id: true, visualId: true, seoImageId: true } });
    mediaIds.push(...series.flatMap((row) => uniqueIds(row.visualId, row.seoImageId)));
    purged += (await this.client.series.deleteMany({ where: { id: { in: series.map((row) => row.id) } } })).count;

    const categories = await this.client.category.findMany({
      where: { ...trashed, products: { none: {} }, children: { none: {} } },
      select: { id: true, imageId: true, bannerId: true, seoImageId: true },
    });
    mediaIds.push(...categories.flatMap((row) => uniqueIds(row.imageId, row.bannerId, row.seoImageId)));
    purged += (await this.client.category.deleteMany({ where: { id: { in: categories.map((row) => row.id) } } })).count;

    const brands = await this.client.brand.findMany({
      where: { ...trashed, products: { none: {} }, series: { none: {} } },
      select: { id: true, logoDarkId: true, logoLightId: true, bannerId: true, seoImageId: true },
    });
    mediaIds.push(...brands.flatMap((row) => uniqueIds(row.logoDarkId, row.logoLightId, row.bannerId, row.seoImageId)));
    purged += (await this.client.brand.deleteMany({ where: { id: { in: brands.map((row) => row.id) } } })).count;

    purged += (await this.client.categoryType.deleteMany({ where: { ...trashed, categories: { none: {} } } })).count;
    return { purged, mediaIds: uniqueIds(mediaIds) };
  }
}
