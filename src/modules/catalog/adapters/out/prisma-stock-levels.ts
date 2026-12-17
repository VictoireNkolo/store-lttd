import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { StockLevel, StockLevels } from "../../ports/stock-levels";

// One query whatever the number of variants; read in the transaction of the stock change.
export class PrismaStockLevels implements StockLevels {
  constructor(private readonly client: TransactionClient) {}

  async of(variantIds: readonly string[]): Promise<StockLevel[]> {
    if (variantIds.length === 0) return [];
    const rows = await this.client.variant.findMany({
      where: { id: { in: [...variantIds] } },
      select: { id: true, sku: true, stock: true, enabled: true, product: { select: { id: true, name: true, lowStockThreshold: true } } },
    });
    return rows.map((row) => ({
      variantId: row.id,
      productId: row.product.id,
      productName: row.product.name,
      sku: row.sku,
      stock: row.stock,
      enabled: row.enabled,
      productThreshold: row.product.lowStockThreshold,
    }));
  }
}
