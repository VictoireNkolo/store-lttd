import type { Prisma, PrismaClient } from "@prisma/client";
import type { CatalogDashboard, CatalogDashboardQueries } from "../../ports/catalog-dashboard";

const ACTIVE_VARIANT: Prisma.VariantWhereInput = { enabled: true, product: { deletedAt: null, status: { not: "archived" } } };

export class PrismaCatalogDashboard implements CatalogDashboardQueries {
  constructor(private readonly prisma: PrismaClient) {}

  // Enabled variants of live products at or below the product threshold, or the Commerce setting when it has none (BO-05 §7).
  private async lowStockVariantIds(defaultThreshold: number, options: { includeSoldOut: boolean }): Promise<string[]> {
    const minimum = options.includeSoldOut ? 0 : 1;
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT v."id" FROM "Variant" v JOIN "Product" p ON p."id" = v."productId"
      WHERE v."enabled" AND p."deletedAt" IS NULL AND p."status" <> 'archived'
        AND v."stock" >= ${minimum} AND v."stock" <= COALESCE(p."lowStockThreshold", ${defaultThreshold})`;
    return rows.map((row) => row.id);
  }

  async summary(lowStockThreshold: number, alertLimit: number): Promise<CatalogDashboard> {
    const [lowStockVariants, alertCandidates] = await Promise.all([
      this.lowStockVariantIds(lowStockThreshold, { includeSoldOut: false }),
      this.lowStockVariantIds(lowStockThreshold, { includeSoldOut: true }),
    ]);
    const [publishedProducts, seriesCount, categoryCount, soldOutVariants, alerts] = await Promise.all([
      this.prisma.product.count({ where: { status: "published", deletedAt: null } }),
      this.prisma.series.count({ where: { deletedAt: null } }),
      this.prisma.category.count({ where: { deletedAt: null } }),
      this.prisma.variant.count({ where: { ...ACTIVE_VARIANT, stock: 0 } }),
      this.prisma.variant.findMany({
        where: { id: { in: alertCandidates } },
        select: { id: true, size: true, stock: true, color: { select: { name: true } }, product: { select: { id: true, name: true, ref: true } } },
        orderBy: [{ stock: "asc" }, { updatedAt: "desc" }],
        take: alertLimit,
      }),
    ]);
    return {
      publishedProducts,
      seriesCount,
      categoryCount,
      soldOutVariants,
      lowStockVariants: lowStockVariants.length,
      alerts: alerts.map((row) => ({ variantId: row.id, productId: row.product.id, productName: row.product.name, productRef: row.product.ref, colorName: row.color.name, size: row.size, stock: row.stock })),
    };
  }
}
