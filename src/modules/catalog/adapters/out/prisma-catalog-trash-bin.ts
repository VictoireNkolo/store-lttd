import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { CatalogTrash, RestoreBlock, TrashedItem, TrashKind } from "../../ports/catalog-trash";

const IN_TRASH = { deletedAt: { not: null } } as const;

type Row = { id: string; name: string; deletedAt: Date | null };

function toItem(kind: TrashKind, row: Row, detail: string | null): TrashedItem {
  return { kind, id: row.id, name: row.name, detail, deletedAt: row.deletedAt ?? new Date(0) };
}

// Trash of the catalog (BO-03.4): what is in it, what keeps an item there, and how it comes back.
export class PrismaCatalogTrashBin implements CatalogTrash {
  constructor(private readonly client: TransactionClient) {}

  async list(): Promise<TrashedItem[]> {
    const [products, series, categories, brands, types] = await Promise.all([
      this.client.product.findMany({ where: IN_TRASH, select: { id: true, name: true, ref: true, deletedAt: true } }),
      this.client.series.findMany({ where: IN_TRASH, select: { id: true, name: true, deletedAt: true, brand: { select: { name: true } } } }),
      this.client.category.findMany({ where: IN_TRASH, select: { id: true, name: true, deletedAt: true, type: { select: { name: true } } } }),
      this.client.brand.findMany({ where: IN_TRASH, select: { id: true, name: true, deletedAt: true } }),
      this.client.categoryType.findMany({ where: IN_TRASH, select: { id: true, name: true, deletedAt: true } }),
    ]);
    return [
      ...products.map((row) => toItem("product", row, row.ref)),
      ...series.map((row) => toItem("series", row, row.brand.name)),
      ...categories.map((row) => toItem("category", row, row.type.name)),
      ...brands.map((row) => toItem("brand", row, null)),
      ...types.map((row) => toItem("categoryType", row, null)),
    ].sort((left, right) => right.deletedAt.getTime() - left.deletedAt.getTime());
  }

  async find(kind: TrashKind, id: string): Promise<TrashedItem | null> {
    const where = { id, ...IN_TRASH };
    const select = { id: true, name: true, deletedAt: true } as const;
    switch (kind) {
      case "product": {
        const row = await this.client.product.findFirst({ where, select: { ...select, ref: true } });
        return row ? toItem(kind, row, row.ref) : null;
      }
      case "series": {
        const row = await this.client.series.findFirst({ where, select });
        return row ? toItem(kind, row, null) : null;
      }
      case "category": {
        const row = await this.client.category.findFirst({ where, select });
        return row ? toItem(kind, row, null) : null;
      }
      case "brand": {
        const row = await this.client.brand.findFirst({ where, select });
        return row ? toItem(kind, row, null) : null;
      }
      case "categoryType": {
        const row = await this.client.categoryType.findFirst({ where, select });
        return row ? toItem(kind, row, null) : null;
      }
    }
  }

  async restoreBlocks(kind: TrashKind, id: string): Promise<RestoreBlock[]> {
    const blocks: RestoreBlock[] = [];
    const trashedName = (row: { name: string; deletedAt: Date | null } | null | undefined, code: RestoreBlock["code"]) => {
      if (row?.deletedAt) blocks.push({ code, name: row.name });
    };
    const parent = { select: { name: true, deletedAt: true } } as const;

    if (kind === "category") {
      const row = await this.client.category.findUnique({ where: { id }, select: { parent, type: parent } });
      trashedName(row?.parent, "parentInTrash");
      trashedName(row?.type, "typeInTrash");
    } else if (kind === "series") {
      trashedName((await this.client.series.findUnique({ where: { id }, select: { brand: parent } }))?.brand, "brandInTrash");
    } else if (kind === "product") {
      const row = await this.client.product.findUnique({ where: { id }, select: { brand: parent, series: parent, categories: { select: { category: parent } } } });
      trashedName(row?.brand, "brandInTrash");
      trashedName(row?.series, "seriesInTrash");
      for (const link of row?.categories ?? []) trashedName(link.category, "categoryInTrash");
    }
    return blocks;
  }

  async productForPublication(productId: string) {
    const row = await this.client.product.findUnique({
      where: { id: productId },
      select: {
        status: true,
        basePrice: true,
        colors: { select: { mediaIds: true } },
        categories: { select: { category: { select: { typeId: true, deletedAt: true } } } },
        variants: { select: { enabled: true, stock: true } },
      },
    });
    if (!row) return null;
    return {
      status: row.status,
      candidate: {
        imageCount: row.colors.reduce((total, color) => total + color.mediaIds.length, 0),
        basePrice: row.basePrice,
        categoryTypeIds: [...new Set(row.categories.filter((link) => link.category.deletedAt === null).map((link) => link.category.typeId))],
        variants: row.variants,
      },
    };
  }

  requiredTypes() {
    return this.client.categoryType.findMany({ where: { deletedAt: null, required: true }, select: { id: true, name: true } });
  }

  async restore(kind: TrashKind, id: string, actorId: string, options: { asHidden?: boolean } = {}): Promise<void> {
    const data = { deletedAt: null, updatedBy: actorId };
    const where = { id };
    switch (kind) {
      case "product":
        await this.client.product.update({ where, data: options.asHidden ? { ...data, status: "hidden" } : data });
        return;
      case "series":
        await this.client.series.update({ where, data });
        return;
      case "category":
        await this.client.category.update({ where, data });
        return;
      case "brand":
        await this.client.brand.update({ where, data });
        return;
      case "categoryType":
        await this.client.categoryType.update({ where, data });
        return;
    }
  }

  async trashProduct(productId: string, actorId: string): Promise<void> {
    await this.client.product.update({ where: { id: productId }, data: { deletedAt: new Date(), updatedBy: actorId } });
  }
}
