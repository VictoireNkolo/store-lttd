import type { Prisma } from "@prisma/client";
import type { Clock } from "@/shared/kernel/clock";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { OrderableVariant, OrderCatalog, StockLedger, StockMove, StockShortage } from "../../ports/orderable-variants";
import type { CatalogPricingFacts, CatalogSelection, PricingFacts, PricingFactsRequest, ProductCard } from "../../ports/pricing-facts";
import type { CatalogItemKind, SelectableCatalogItems, SelectableProduct, SelectableVariant } from "../../ports/selectable-items";

function publishedWhere(now: Date): Prisma.ProductWhereInput {
  return { status: "published", deletedAt: null, OR: [{ publishAt: null }, { publishAt: { lte: now } }] };
}

function mainMediaId(colors: { mediaIds: string[] }[]): string | null {
  return colors[0]?.mediaIds[0] ?? null;
}

const MAIN_IMAGE = { colors: { select: { mediaIds: true }, orderBy: { position: "asc" as const }, take: 1 } };

// Public ports of the catalog for campaigns (pricing facts, product cards) and orders (variants, stock).
// One query per call, whatever the number of items (no N+1).
export class PrismaCommerceCatalog implements CatalogPricingFacts, OrderCatalog, StockLedger, SelectableCatalogItems {
  constructor(
    private readonly client: TransactionClient,
    private readonly clock: Clock,
  ) {}

  async factsFor(requests: readonly PricingFactsRequest[]): Promise<PricingFacts[]> {
    if (requests.length === 0) return [];
    const productIds = [...new Set(requests.map((request) => request.productId))];
    const variantIds = [...new Set(requests.flatMap((request) => (request.variantId ? [request.variantId] : [])))];
    const products = await this.client.product.findMany({
      where: { id: { in: productIds }, deletedAt: null },
      select: {
        id: true,
        basePrice: true,
        brandId: true,
        seriesId: true,
        categories: { select: { category: { select: { id: true, parentId: true } } } },
        variants: variantIds.length > 0 ? { where: { id: { in: variantIds } }, select: { id: true, price: true } } : false,
      },
    });
    const byId = new Map(products.map((product) => [product.id, product]));

    return requests.flatMap((request) => {
      const product = byId.get(request.productId);
      if (!product) return [];
      const variant = request.variantId ? product.variants?.find((candidate) => candidate.id === request.variantId) : undefined;
      if (request.variantId && !variant) return [];
      const categoryIds = [...new Set(product.categories.flatMap(({ category }) => (category.parentId ? [category.id, category.parentId] : [category.id])))];
      return [{ productId: product.id, variantId: variant?.id ?? null, basePrice: product.basePrice, variantPrice: variant?.price ?? null, categoryIds, brandId: product.brandId, seriesId: product.seriesId }];
    });
  }

  async publishedProductIdsIn(selection: CatalogSelection): Promise<string[]> {
    const targets = [...selection.targetIds];
    const scopeWhere: Record<CatalogSelection["scope"], Prisma.ProductWhereInput> = {
      all: {},
      categories: { categories: { some: { OR: [{ categoryId: { in: targets } }, { category: { parentId: { in: targets } } }] } } },
      brands: { brandId: { in: targets } },
      series: { seriesId: { in: targets } },
      products: { id: { in: targets } },
      variants: { variants: { some: { id: { in: targets } } } },
    };
    const rows = await this.client.product.findMany({
      where: { AND: [publishedWhere(this.clock.now()), scopeWhere[selection.scope], { id: { notIn: [...selection.excludedProductIds] } }] },
      select: { id: true },
      orderBy: [{ position: "asc" }, { name: "asc" }],
    });
    return rows.map((row) => row.id);
  }

  async productCards(productIds: readonly string[]): Promise<ProductCard[]> {
    if (productIds.length === 0) return [];
    const rows = await this.client.product.findMany({
      where: { AND: [publishedWhere(this.clock.now()), { id: { in: [...productIds] } }] },
      select: { id: true, ref: true, slug: true, name: true, basePrice: true, ...MAIN_IMAGE },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    return productIds.flatMap((id) => {
      const row = byId.get(id);
      return row ? [{ id: row.id, ref: row.ref, slug: row.slug, name: row.name, basePrice: row.basePrice, mainMediaId: mainMediaId(row.colors) }] : [];
    });
  }

  async holdVariants(variantIds: readonly string[]): Promise<void> {
    if (variantIds.length === 0) return;
    await this.client.$queryRaw`SELECT "id" FROM "Variant" WHERE "id" = ANY(${[...variantIds]}::text[]) FOR SHARE`;
  }

  async variants(variantIds: readonly string[]): Promise<OrderableVariant[]> {
    if (variantIds.length === 0) return [];
    const now = this.clock.now();
    const rows = await this.client.variant.findMany({
      where: { id: { in: [...variantIds] } },
      select: {
        id: true,
        size: true,
        stock: true,
        enabled: true,
        color: { select: { name: true } },
        product: {
          select: {
            id: true,
            ref: true,
            slug: true,
            name: true,
            status: true,
            deletedAt: true,
            publishAt: true,
            availability: true,
            brand: { select: { name: true } },
            ...MAIN_IMAGE,
          },
        },
      },
    });
    return rows.map((row) => {
      const product = row.product;
      const published = product.status === "published" && product.deletedAt === null && (product.publishAt === null || product.publishAt <= now);
      return {
        variantId: row.id,
        productId: product.id,
        productRef: product.ref,
        productSlug: product.slug,
        productName: product.name,
        brandName: product.brand.name,
        colorName: row.color.name,
        size: row.size,
        stock: row.stock,
        purchasable: published && product.availability === "available" && row.enabled,
        mainMediaId: mainMediaId(product.colors),
      };
    });
  }

  // Conditional decrement (stock >= quantity) checked by the number of updated rows: never a read-then-write.
  async reserve(moves: readonly StockMove[]): Promise<StockShortage[]> {
    const shortages: StockShortage[] = [];
    for (const move of moves) {
      const { count } = await this.client.variant.updateMany({ where: { id: move.variantId, stock: { gte: move.quantity } }, data: { stock: { decrement: move.quantity } } });
      if (count === 1) continue;
      const current = await this.client.variant.findUnique({ where: { id: move.variantId }, select: { stock: true } });
      shortages.push({ variantId: move.variantId, requested: move.quantity, available: current?.stock ?? 0 });
    }
    return shortages;
  }

  async release(moves: readonly StockMove[]): Promise<void> {
    for (const move of moves) {
      await this.client.variant.updateMany({ where: { id: move.variantId }, data: { stock: { increment: move.quantity } } });
    }
  }

  selectableProducts(): Promise<SelectableProduct[]> {
    return this.client.product.findMany({ where: { deletedAt: null }, select: { id: true, ref: true, name: true }, orderBy: { name: "asc" } });
  }

  async existingIds(kind: CatalogItemKind, ids: readonly string[]): Promise<string[]> {
    const where = { id: { in: [...ids] } };
    const select = { id: true } as const;
    if (ids.length === 0) return [];
    const rows =
      kind === "products"
        ? await this.client.product.findMany({ where, select })
        : kind === "variants"
          ? await this.client.variant.findMany({ where, select })
          : kind === "brands"
            ? await this.client.brand.findMany({ where, select })
            : kind === "series"
              ? await this.client.series.findMany({ where, select })
              : await this.client.category.findMany({ where, select });
    return rows.map((row) => row.id);
  }

  async selectableVariants(): Promise<SelectableVariant[]> {
    const rows = await this.client.variant.findMany({
      where: { enabled: true, product: { deletedAt: null } },
      select: { id: true, sku: true, productId: true, size: true, color: { select: { name: true } }, product: { select: { name: true } } },
      orderBy: [{ product: { name: "asc" } }, { sku: "asc" }],
    });
    return rows.map((row) => ({ id: row.id, productId: row.productId, sku: row.sku, label: `${row.product.name} · ${row.color.name} · ${row.size}` }));
  }
}
