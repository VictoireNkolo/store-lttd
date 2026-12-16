import type { Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { normalizeGuideText, parseSizeGuide } from "../../application/size-guide";
import {
  ADMIN_PAGE_SIZE,
  type CatalogAdminQueries,
  type EditorOptions,
  type Page,
  type ProductEditorData,
  type ProductListFilter,
  type ProductListItem,
  type StockGrid,
  type TaxonomyLists,
  type TaxonomyQueries,
} from "../../ports/catalog-admin-queries";
import { sanitizeRichDoc } from "@/shared/kernel/rich-text";

const SORT_COLUMNS = { name: "name", ref: "ref", price: "basePrice", status: "status", updated: "updatedAt" } as const;

// Most recently modified first unless the administrator picked a column.
function productOrder(sort: ProductListFilter["sort"]): Prisma.ProductOrderByWithRelationInput {
  return sort ? { [SORT_COLUMNS[sort.field]]: sort.direction } : { updatedAt: "desc" };
}

export class PrismaCatalogAdminQueries implements CatalogAdminQueries {
  constructor(
    private readonly client: TransactionClient,
    // Read at each query: the threshold is a setting an administrator can change at any time.
    private readonly readLowStockThreshold: () => Promise<number>,
  ) {}

  async listProducts(filter: ProductListFilter): Promise<Page<ProductListItem>> {
    const lowStockThreshold = await this.readLowStockThreshold();
    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.seriesId ? { seriesId: filter.seriesId } : {}),
      ...(filter.categoryId ? { categories: { some: { categoryId: filter.categoryId } } } : {}),
      ...(filter.lowStockOnly ? { id: { in: await this.lowStockProductIds(lowStockThreshold) } } : {}),
      ...(filter.search
        ? { OR: [{ name: { contains: filter.search, mode: "insensitive" } }, { ref: { contains: filter.search, mode: "insensitive" } }] }
        : {}),
    };

    const [total, rows] = await Promise.all([
      this.client.product.count({ where }),
      this.client.product.findMany({
        where,
        orderBy: [productOrder(filter.sort), { id: "asc" }],
        skip: (filter.page - 1) * ADMIN_PAGE_SIZE,
        take: ADMIN_PAGE_SIZE,
        select: {
          id: true,
          ref: true,
          name: true,
          status: true,
          basePrice: true,
          updatedAt: true,
          series: { select: { name: true } },
          categories: { select: { category: { select: { name: true } } } },
          lowStockThreshold: true,
          variants: { select: { stock: true, enabled: true } },
        },
      }),
    ]);

    return {
      total,
      page: filter.page,
      pageCount: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
      items: rows.map((row) => {
        const enabled = row.variants.filter((variant) => variant.enabled);
        const threshold = row.lowStockThreshold ?? lowStockThreshold;
        return {
          id: row.id,
          ref: row.ref,
          name: row.name,
          status: row.status,
          seriesName: row.series?.name ?? null,
          categoryNames: row.categories.map((link) => link.category.name),
          basePrice: row.basePrice,
          totalStock: enabled.reduce((sum, variant) => sum + variant.stock, 0),
          soldOutCount: enabled.filter((variant) => variant.stock === 0).length,
          lowStockCount: enabled.filter((variant) => variant.stock > 0 && variant.stock <= threshold).length,
          updatedAt: row.updatedAt,
        };
      }),
    };
  }

  // Products with an enabled variant at or below their own threshold, or the Commerce setting when they have none (BO-05 §7).
  private async lowStockProductIds(defaultThreshold: number): Promise<string[]> {
    const rows = await this.client.$queryRaw<{ id: string }[]>`
      SELECT p."id" FROM "Product" p
      WHERE p."deletedAt" IS NULL AND EXISTS (
        SELECT 1 FROM "Variant" v
        WHERE v."productId" = p."id" AND v."enabled" AND v."stock" <= COALESCE(p."lowStockThreshold", ${defaultThreshold})
      )`;
    return rows.map((row) => row.id);
  }

  async stockGrid(productId: string): Promise<StockGrid | null> {
    return (await this.stockGrids([productId])).get(productId) ?? null;
  }

  async stockGrids(productIds: string[]): Promise<Map<string, StockGrid>> {
    const rows = await this.client.product.findMany({
      where: { id: { in: productIds }, deletedAt: null },
      select: {
        id: true,
        sizeChart: { select: { sizes: true } },
        colors: { orderBy: { position: "asc" }, select: { color: { select: { id: true, name: true, hex: true } } } },
        variants: { select: { id: true, colorId: true, size: true, sku: true, stock: true, enabled: true, price: true } },
      },
    });
    return new Map(
      rows.map((row) => [
        row.id,
        {
          productId: row.id,
          colors: row.colors.map((link) => link.color),
          sizes: row.sizeChart.sizes,
          cells: row.variants.map(({ id, ...variant }) => ({ ...variant, variantId: id })),
        },
      ]),
    );
  }

  async editorOptions(): Promise<EditorOptions> {
    const notDeleted = { deletedAt: null };
    const [brands, series, types, sizeCharts, colors, attributes] = await Promise.all([
      this.client.brand.findMany({ where: notDeleted, orderBy: { position: "asc" }, select: { id: true, name: true } }),
      this.client.series.findMany({ where: notDeleted, orderBy: { position: "asc" }, select: { id: true, name: true, brandId: true } }),
      this.client.categoryType.findMany({
        where: notDeleted,
        orderBy: { position: "asc" },
        select: {
          id: true,
          name: true,
          assignment: true,
          required: true,
          categories: { where: notDeleted, orderBy: { position: "asc" }, select: { id: true, name: true } },
        },
      }),
      this.client.sizeChart.findMany({ orderBy: { position: "asc" }, select: { id: true, name: true, sizes: true } }),
      this.client.color.findMany({ orderBy: { position: "asc" }, select: { id: true, name: true, hex: true } }),
      this.client.attribute.findMany({ orderBy: { position: "asc" }, select: { key: true, label: true } }),
    ]);
    return { brands, series, categoryTypes: types, sizeCharts, colors, attributes };
  }

  async productForEditor(productId: string): Promise<ProductEditorData | null> {
    const row = await this.client.product.findFirst({
      where: { id: productId, deletedAt: null },
      include: {
        categories: true,
        colors: { orderBy: { position: "asc" }, select: { colorId: true, mediaIds: true, color: { select: { name: true, hex: true } } } },
        suggestions: { orderBy: { position: "asc" }, select: { suggestedProductId: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      status: row.status,
      updatedAt: row.updatedAt,
      colorIds: row.colors.map((color) => color.colorId),
      colorMedia: row.colors.map((color) => ({ colorId: color.colorId, name: color.color.name, hex: color.color.hex, mediaIds: color.mediaIds })),
      suggestedProductIds: row.suggestions.map((suggestion) => suggestion.suggestedProductId),
      ref: row.ref,
      slug: row.slug,
      name: row.name,
      shortDescription: row.shortDescription,
      description: sanitizeRichDoc(row.description),
      brandId: row.brandId,
      seriesId: row.seriesId,
      categoryIds: row.categories.map((link) => link.categoryId),
      attributes: (row.attributes ?? {}) as Record<string, string>,
      basePrice: row.basePrice,
      sizeChartId: row.sizeChartId,
      availability: row.availability,
      newOverride: row.newOverride,
      bestSeller: row.bestSeller,
      staffPick: row.staffPick,
      publishAt: row.publishAt,
      lowStockThreshold: row.lowStockThreshold,
      seoTitle: row.seoTitle,
      seoDescription: row.seoDescription,
      seoImageId: row.seoImageId,
    };
  }
}

export class PrismaTaxonomyQueries implements TaxonomyQueries {
  constructor(private readonly client: TransactionClient) {}

  async taxonomyLists(): Promise<TaxonomyLists> {
    const live = { deletedAt: null };
    const liveProducts = { where: { product: live } };
    const [types, categories, brands, series, colors, sizeCharts, attributes] = await Promise.all([
      this.client.categoryType.findMany({ where: live, orderBy: { position: "asc" }, include: { _count: { select: { categories: { where: live } } } } }),
      this.client.category.findMany({ where: live, orderBy: [{ typeId: "asc" }, { position: "asc" }], include: { _count: { select: { products: liveProducts } } } }),
      this.client.brand.findMany({ where: live, orderBy: { position: "asc" }, include: { _count: { select: { series: { where: live }, products: { where: live } } } } }),
      this.client.series.findMany({ where: live, orderBy: { position: "asc" }, include: { _count: { select: { products: { where: live } } } } }),
      this.client.color.findMany({ orderBy: { position: "asc" }, include: { _count: { select: { variants: true, productColors: true } } } }),
      this.client.sizeChart.findMany({ orderBy: { position: "asc" }, include: { _count: { select: { products: true, categories: true } } } }),
      this.client.attribute.findMany({ orderBy: { position: "asc" } }),
    ]);
    return {
      categoryTypes: types.map(({ _count, ...type }) => ({ ...type, categoryCount: _count.categories })),
      categories: categories.map(({ _count, ...category }) => ({ ...category, productCount: _count.products })),
      brands: brands.map(({ _count, ...brand }) => ({ ...brand, seriesCount: _count.series, productCount: _count.products })),
      series: series.map(({ _count, ...item }) => ({ ...item, productCount: _count.products })),
      colors: colors.map(({ _count, ...color }) => ({ ...color, usage: _count.variants + _count.productColors })),
      sizeCharts: sizeCharts.map((chart) => ({ id: chart.id, slug: chart.slug, name: chart.name, sizes: chart.sizes, guide: parseSizeGuide(chart.guide), guideText: normalizeGuideText(chart.guideText), usage: chart._count.products + chart._count.categories })),
      attributes,
    };
  }
}
