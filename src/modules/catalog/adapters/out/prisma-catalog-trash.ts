import type { TrashSource } from "@/shared/kernel/trash";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Purge of the catalog trash (BO-03.4), leaves first: products (their variants, colors and suggestions go with
// them), then series, categories, brands and category types. An item that a live one still depends on stays in
// the trash and is retried at the next run (a category tree is emptied one level per run).
export class PrismaCatalogTrash implements TrashSource {
  readonly name = "catalog";

  constructor(private readonly client: TransactionClient) {}

  async purgeDeletedBefore(cutoff: Date): Promise<number> {
    const trashed = { deletedAt: { lt: cutoff } };
    const products = await this.client.product.deleteMany({ where: trashed });
    const series = await this.client.series.deleteMany({ where: { ...trashed, products: { none: {} } } });
    const categories = await this.client.category.deleteMany({ where: { ...trashed, products: { none: {} }, children: { none: {} } } });
    const brands = await this.client.brand.deleteMany({ where: { ...trashed, products: { none: {} }, series: { none: {} } } });
    const types = await this.client.categoryType.deleteMany({ where: { ...trashed, categories: { none: {} } } });
    return products.count + series.count + categories.count + brands.count + types.count;
  }
}
