import type { SitemapEntry, SitemapSource } from "@/modules/seo/ports/sitemap-source";
import type { Clock } from "@/shared/kernel/clock";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

const LIVE = { deletedAt: null, status: "published" as const };

// Published products, categories, brands and series: what the storefront serves (docs/back-office/07 §6).
// A scheduled product (`publishAt` in the future) is not listed before its date.
export class PrismaCatalogSitemapSource implements SitemapSource {
  constructor(
    private readonly client: TransactionClient,
    private readonly clock: Clock,
  ) {}

  async entries(): Promise<SitemapEntry[]> {
    const [products, categories, brands, series] = await Promise.all([
      this.client.product.findMany({ where: { ...LIVE, OR: [{ publishAt: null }, { publishAt: { lte: this.clock.now() } }] }, select: { slug: true, updatedAt: true } }),
      this.client.category.findMany({ where: { ...LIVE, type: LIVE }, select: { slug: true, updatedAt: true, type: { select: { slug: true } } } }),
      this.client.brand.findMany({ where: LIVE, select: { slug: true, updatedAt: true } }),
      this.client.series.findMany({ where: { ...LIVE, brand: LIVE }, select: { slug: true, updatedAt: true } }),
    ]);
    return [
      ...products.map((row) => ({ path: `/store/produit/${row.slug}`, lastModified: row.updatedAt })),
      ...categories.map((row) => ({ path: `/store/${row.type.slug}/${row.slug}`, lastModified: row.updatedAt })),
      ...brands.map((row) => ({ path: `/marques/${row.slug}`, lastModified: row.updatedAt })),
      ...series.map((row) => ({ path: `/series/${row.slug}`, lastModified: row.updatedAt })),
    ];
  }
}
