import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { MediaUsage, MediaUsageSource } from "@/modules/media/ports/media-usage-source";

const MODULE = "catalog";

// Where the catalog references a media (BO-07 §5, "Utilisé par"). Implements the public port of the media module.
// Soft-deleted items still count: restoring them from the trash must not find a missing image.
export class PrismaCatalogMediaUsage implements MediaUsageSource {
  constructor(private readonly client: TransactionClient) {}

  async usagesOf(mediaIds: string[]): Promise<MediaUsage[]> {
    if (mediaIds.length === 0) return [];
    const wanted = new Set(mediaIds);
    const only = (candidates: (string | null)[]) => candidates.filter((id): id is string => id !== null && wanted.has(id));
    const usage = (mediaId: string, entityType: string, entityId: string, entityName: string, field: string, href: string): MediaUsage => ({
      mediaId,
      module: MODULE,
      entityType,
      entityId,
      entityName,
      field,
      href,
    });

    const [productColors, products, categories, brands, series] = await Promise.all([
      this.client.productColor.findMany({
        where: { mediaIds: { hasSome: mediaIds } },
        select: { mediaIds: true, product: { select: { id: true, name: true } } },
      }),
      this.client.product.findMany({ where: { seoImageId: { in: mediaIds } }, select: { id: true, name: true, seoImageId: true } }),
      this.client.category.findMany({
        where: { OR: [{ imageId: { in: mediaIds } }, { bannerId: { in: mediaIds } }, { seoImageId: { in: mediaIds } }] },
        select: { id: true, name: true, imageId: true, bannerId: true, seoImageId: true },
      }),
      this.client.brand.findMany({
        where: { OR: [{ logoDarkId: { in: mediaIds } }, { logoLightId: { in: mediaIds } }, { bannerId: { in: mediaIds } }, { seoImageId: { in: mediaIds } }] },
        select: { id: true, name: true, logoDarkId: true, logoLightId: true, bannerId: true, seoImageId: true },
      }),
      this.client.series.findMany({
        where: { OR: [{ visualId: { in: mediaIds } }, { seoImageId: { in: mediaIds } }] },
        select: { id: true, name: true, visualId: true, seoImageId: true },
      }),
    ]);

    return [
      ...productColors.flatMap((color) =>
        only(color.mediaIds).map((id) => usage(id, "product", color.product.id, color.product.name, "colorImages", `/admin/produits/${color.product.id}`)),
      ),
      ...products.flatMap((product) => only([product.seoImageId]).map((id) => usage(id, "product", product.id, product.name, "seoImage", `/admin/produits/${product.id}`))),
      ...categories.flatMap((category) => [
        ...only([category.imageId]).map((id) => usage(id, "category", category.id, category.name, "image", "/admin/categories")),
        ...only([category.bannerId]).map((id) => usage(id, "category", category.id, category.name, "banner", "/admin/categories")),
        ...only([category.seoImageId]).map((id) => usage(id, "category", category.id, category.name, "seoImage", "/admin/categories")),
      ]),
      ...brands.flatMap((brand) => [
        ...only([brand.logoDarkId]).map((id) => usage(id, "brand", brand.id, brand.name, "logoDark", "/admin/series?onglet=marques")),
        ...only([brand.logoLightId]).map((id) => usage(id, "brand", brand.id, brand.name, "logoLight", "/admin/series?onglet=marques")),
        ...only([brand.bannerId]).map((id) => usage(id, "brand", brand.id, brand.name, "banner", "/admin/series?onglet=marques")),
        ...only([brand.seoImageId]).map((id) => usage(id, "brand", brand.id, brand.name, "seoImage", "/admin/series?onglet=marques")),
      ]),
      ...series.flatMap((item) => [
        ...only([item.visualId]).map((id) => usage(id, "series", item.id, item.name, "visual", "/admin/series")),
        ...only([item.seoImageId]).map((id) => usage(id, "series", item.id, item.name, "seoImage", "/admin/series")),
      ]),
    ];
  }
}
