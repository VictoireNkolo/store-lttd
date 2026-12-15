import { Prisma, type PrismaClient } from "@prisma/client";
import type { CatalogDashboard, CatalogDashboardQueries, StockAlert } from "../../ports/catalog-dashboard";

const ACTIVE_VARIANT: Prisma.VariantWhereInput = { enabled: true, product: { deletedAt: null, status: { not: "archived" } } };

// Enabled variants of live products at or below the product threshold, or the Commerce setting when it has none (BO-05 §7).
function lowStockCondition(defaultThreshold: number): Prisma.Sql {
  return Prisma.sql`v."enabled" AND p."deletedAt" IS NULL AND p."status" <> 'archived' AND v."stock" <= COALESCE(p."lowStockThreshold", ${defaultThreshold})`;
}

export class PrismaCatalogDashboard implements CatalogDashboardQueries {
  constructor(private readonly prisma: PrismaClient) {}

  private async lowStockCount(defaultThreshold: number): Promise<number> {
    const [row] = await this.prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*) AS "count" FROM "Variant" v JOIN "Product" p ON p."id" = v."productId"
      WHERE ${lowStockCondition(defaultThreshold)} AND v."stock" > 0`;
    return Number(row?.count ?? 0);
  }

  // Sold out first, then the lowest stocks; only the rows shown are read.
  private alerts(defaultThreshold: number, limit: number): Promise<StockAlert[]> {
    return this.prisma.$queryRaw<StockAlert[]>`
      SELECT v."id" AS "variantId", p."id" AS "productId", p."name" AS "productName", p."ref" AS "productRef", c."name" AS "colorName", v."size", v."stock"
      FROM "Variant" v JOIN "Product" p ON p."id" = v."productId" JOIN "Color" c ON c."id" = v."colorId"
      WHERE ${lowStockCondition(defaultThreshold)}
      ORDER BY v."stock" ASC, v."updatedAt" DESC
      LIMIT ${limit}`;
  }

  async summary(lowStockThreshold: number, alertLimit: number): Promise<CatalogDashboard> {
    const [publishedProducts, seriesCount, categoryCount, soldOutVariants, lowStockVariants, alerts] = await Promise.all([
      this.prisma.product.count({ where: { status: "published", deletedAt: null } }),
      this.prisma.series.count({ where: { deletedAt: null } }),
      this.prisma.category.count({ where: { deletedAt: null } }),
      this.prisma.variant.count({ where: { ...ACTIVE_VARIANT, stock: 0 } }),
      this.lowStockCount(lowStockThreshold),
      this.alerts(lowStockThreshold, alertLimit),
    ]);
    return { publishedProducts, seriesCount, categoryCount, soldOutVariants, lowStockVariants, alerts };
  }
}
