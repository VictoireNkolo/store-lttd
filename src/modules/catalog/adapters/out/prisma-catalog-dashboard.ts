import type { Prisma, PrismaClient } from "@prisma/client";
import type { CatalogDashboard, CatalogDashboardQueries } from "../../ports/catalog-dashboard";

const ACTIVE_VARIANT: Prisma.VariantWhereInput = { enabled: true, product: { deletedAt: null, status: { not: "archived" } } };

export class PrismaCatalogDashboard implements CatalogDashboardQueries {
  constructor(private readonly prisma: PrismaClient) {}

  async summary(lowStockThreshold: number, alertLimit: number): Promise<CatalogDashboard> {
    const [publishedProducts, seriesCount, categoryCount, soldOutVariants, lowStockVariants, alerts] = await Promise.all([
      this.prisma.product.count({ where: { status: "published", deletedAt: null } }),
      this.prisma.series.count({ where: { deletedAt: null } }),
      this.prisma.category.count({ where: { deletedAt: null } }),
      this.prisma.variant.count({ where: { ...ACTIVE_VARIANT, stock: 0 } }),
      this.prisma.variant.count({ where: { ...ACTIVE_VARIANT, stock: { gt: 0, lte: lowStockThreshold } } }),
      this.prisma.variant.findMany({
        where: { ...ACTIVE_VARIANT, stock: { lte: lowStockThreshold } },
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
      lowStockVariants,
      alerts: alerts.map((row) => ({ variantId: row.id, productId: row.product.id, productName: row.product.name, productRef: row.product.ref, colorName: row.color.name, size: row.size, stock: row.stock })),
    };
  }
}
