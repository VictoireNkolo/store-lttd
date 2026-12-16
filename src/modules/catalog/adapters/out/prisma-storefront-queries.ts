import { Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type {
  BrandRecord,
  CategoryRecord,
  FilterDefinitions,
  ProductDetailRecord,
  SeriesRecord,
  SizeChartRecord,
  StoreIndexEntry,
} from "../../application/storefront-types";
import { normalizeGuideText, parseSizeGuide } from "../../application/size-guide";
import type { SearchHit, StorefrontQueries } from "../../ports/storefront-queries";

const LIVE = { deletedAt: null, status: "published" as const };
const MAX_TERMS = 5;

type CategoryInfo = { slug: string; typeSlug: string; parentId: string | null };

const PRODUCT_INCLUDE = {
  brand: { select: { id: true, slug: true, name: true } },
  series: { select: { id: true, slug: true, name: true, status: true, deletedAt: true } },
  categories: { select: { categoryId: true } },
  colors: { orderBy: { position: "asc" as const }, select: { colorId: true, mediaIds: true, color: { select: { id: true, code: true, name: true, hex: true } } } },
  sizeChart: { select: { sizes: true, guide: true, guideText: true } },
  variants: { where: { enabled: true }, select: { id: true, colorId: true, size: true, stock: true, price: true }, orderBy: { sku: "asc" as const } },
} satisfies Prisma.ProductInclude;

// Only the identifiers: StorefrontCatalog keeps those present in the index (published and visible).
const DETAIL_INCLUDE = {
  ...PRODUCT_INCLUDE,
  suggestions: { select: { suggestedProductId: true }, orderBy: { position: "asc" as const } },
} satisfies Prisma.ProductInclude;

type ProductRow = Prisma.ProductGetPayload<{ include: typeof PRODUCT_INCLUDE }>;

// Slugs of a product's categories by type, each category carrying its parent (a child category is also its parent's).
function categorySlugsOf(row: ProductRow, categories: Map<string, CategoryInfo>): Record<string, string[]> {
  const byType: Record<string, Set<string>> = {};
  for (const link of row.categories) {
    let current = categories.get(link.categoryId);
    while (current) {
      (byType[current.typeSlug] ??= new Set()).add(current.slug);
      current = current.parentId ? categories.get(current.parentId) : undefined;
    }
  }
  return Object.fromEntries(Object.entries(byType).map(([type, slugs]) => [type, [...slugs]]));
}

function toEntry(row: ProductRow, categories: Map<string, CategoryInfo>): StoreIndexEntry {
  const seriesIsLive = row.series && row.series.status === "published" && row.series.deletedAt === null;
  return {
    id: row.id,
    ref: row.ref,
    slug: row.slug,
    name: row.name,
    shortDescription: row.shortDescription,
    brand: row.brand,
    series: row.series && seriesIsLive ? { id: row.series.id, slug: row.series.slug, name: row.series.name } : null,
    categories: categorySlugsOf(row, categories),
    availability: row.availability,
    newOverride: row.newOverride,
    bestSeller: row.bestSeller,
    staffPick: row.staffPick,
    staffPickPosition: row.staffPickPosition,
    lowStockThreshold: row.lowStockThreshold,
    addedAt: row.addedAt,
    position: row.position,
    colors: row.colors.map((link) => ({ id: link.color.id, code: link.color.code, name: link.color.name, hex: link.color.hex, mediaIds: link.mediaIds })),
    sizeChartSizes: row.sizeChart.sizes,
    variants: row.variants,
  };
}

// Words of the search box, accent- and case-folded in SQL; very short words and extra words are dropped.
export function searchTerms(raw: string): string[] {
  return raw
    .trim()
    .split(/\s+/)
    .filter((term) => term.length > 0)
    .slice(0, MAX_TERMS);
}

export class PrismaStorefrontQueries implements StorefrontQueries {
  constructor(private readonly client: TransactionClient) {}

  private async categoryMap(): Promise<Map<string, CategoryInfo>> {
    const rows = await this.client.category.findMany({
      where: { ...LIVE, type: { ...LIVE } },
      select: { id: true, slug: true, parentId: true, type: { select: { slug: true } } },
    });
    return new Map(rows.map((row) => [row.id, { slug: row.slug, typeSlug: row.type.slug, parentId: row.parentId }]));
  }

  private visible(now: Date): Prisma.ProductWhereInput {
    return { ...LIVE, OR: [{ publishAt: null }, { publishAt: { lte: now } }] };
  }

  async index(now: Date): Promise<StoreIndexEntry[]> {
    const [rows, categories] = await Promise.all([
      this.client.product.findMany({ where: this.visible(now), include: PRODUCT_INCLUDE, orderBy: [{ addedAt: "desc" }, { position: "asc" }] }),
      this.categoryMap(),
    ]);
    return rows.map((row) => toEntry(row, categories));
  }

  async definitions(): Promise<FilterDefinitions> {
    const [types, brands, series] = await Promise.all([
      this.client.categoryType.findMany({
        where: { ...LIVE, showInFilters: true },
        orderBy: { position: "asc" },
        select: {
          slug: true,
          name: true,
          categories: { where: LIVE, orderBy: { position: "asc" }, select: { id: true, slug: true, name: true, parentId: true } },
        },
      }),
      this.client.brand.findMany({ where: LIVE, orderBy: { position: "asc" }, select: { id: true, slug: true, name: true } }),
      this.client.series.findMany({ where: LIVE, orderBy: { position: "asc" }, select: { id: true, slug: true, name: true, brandId: true } }),
    ]);
    return { types, brands, series };
  }

  async search(term: string): Promise<SearchHit[]> {
    const terms = searchTerms(term);
    if (terms.length === 0) return [];
    const haystack = Prisma.sql`unaccent(lower(concat_ws(' ', p."name", p."ref", b."name", s."name", p."shortDescription",
      (SELECT string_agg(c."name", ' ') FROM "ProductCategory" pc JOIN "Category" c ON c."id" = pc."categoryId" WHERE pc."productId" = p."id"))))`;
    const name = Prisma.sql`unaccent(lower(p."name"))`;
    const everyTermFound = Prisma.join(terms.map((word) => Prisma.sql`strpos(${haystack}, unaccent(lower(${word}))) > 0`), " AND ");
    const nameScore = Prisma.join(terms.map((word) => Prisma.sql`(CASE WHEN strpos(${name}, unaccent(lower(${word}))) > 0 THEN 3 ELSE 0 END)`), " + ");
    const whole = terms.join(" ");

    // The similarity branch tolerates a typo in a single word ("hodie").
    const rows = await this.client.$queryRaw<{ id: string; score: number }[]>`
      SELECT p."id" AS id,
             (${nameScore} + (CASE WHEN unaccent(lower(p."ref")) = unaccent(lower(${whole})) THEN 5 ELSE 0 END)
              + similarity(${name}, unaccent(lower(${whole}))))::float8 AS score
        FROM "Product" p
        JOIN "Brand" b ON b."id" = p."brandId"
        LEFT JOIN "Series" s ON s."id" = p."seriesId"
       WHERE p."status" = 'published' AND p."deletedAt" IS NULL
         AND (p."publishAt" IS NULL OR p."publishAt" <= now())
         AND ((${everyTermFound}) OR similarity(${name}, unaccent(lower(${whole}))) > 0.4)
       ORDER BY score DESC
       LIMIT 500`;
    return rows;
  }

  async detail(slug: string, now: Date): Promise<ProductDetailRecord | null> {
    return this.loadDetail({ ...this.visible(now), slug });
  }

  async detailForPreview(productId: string): Promise<ProductDetailRecord | null> {
    return this.loadDetail({ id: productId, deletedAt: null });
  }

  private async loadDetail(where: Prisma.ProductWhereInput): Promise<ProductDetailRecord | null> {
    const [row, categories, attributes] = await Promise.all([
      this.client.product.findFirst({ where, include: DETAIL_INCLUDE }),
      this.categoryMap(),
      this.client.attribute.findMany({ select: { key: true, label: true }, orderBy: { position: "asc" } }),
    ]);
    if (!row) return null;
    return {
      ...toEntry(row, categories),
      description: row.description,
      attributes: Object.fromEntries(Object.entries((row.attributes ?? {}) as Record<string, unknown>).map(([key, value]) => [key, String(value)])),
      attributeLabels: Object.fromEntries(attributes.map((attribute) => [attribute.key, attribute.label])),
      sizeChart: { sizes: row.sizeChart.sizes, guide: parseSizeGuide(row.sizeChart.guide), guideText: normalizeGuideText(row.sizeChart.guideText) },
      seoTitle: row.seoTitle,
      seoDescription: row.seoDescription,
      seoImageId: row.seoImageId,
      suggestedProductIds: row.suggestions.map((suggestion) => suggestion.suggestedProductId),
    };
  }

  async categories(): Promise<CategoryRecord[]> {
    const rows = await this.client.category.findMany({
      where: { ...LIVE, type: { ...LIVE } },
      orderBy: [{ type: { position: "asc" } }, { position: "asc" }],
      include: { type: { select: { slug: true, name: true, showInMenu: true, showOnHome: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      imageId: row.imageId,
      bannerId: row.bannerId,
      typeSlug: row.type.slug,
      typeName: row.type.name,
      typeShowInMenu: row.type.showInMenu,
      typeShowOnHome: row.type.showOnHome,
      parentId: row.parentId,
      showInMenu: row.showInMenu,
      showOnHome: row.showOnHome,
      seoTitle: row.seoTitle,
      seoDescription: row.seoDescription,
      seoImageId: row.seoImageId,
    }));
  }

  async series(): Promise<SeriesRecord[]> {
    const rows = await this.client.series.findMany({
      where: { ...LIVE, brand: { ...LIVE } },
      orderBy: [{ featured: "desc" }, { position: "asc" }],
      include: { brand: { select: { id: true, slug: true, name: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      visualId: row.visualId,
      background: row.background,
      brand: row.brand,
      seoTitle: row.seoTitle,
      seoDescription: row.seoDescription,
      seoImageId: row.seoImageId,
    }));
  }

  async sizeCharts(): Promise<SizeChartRecord[]> {
    const rows = await this.client.sizeChart.findMany({ orderBy: { position: "asc" }, select: { slug: true, name: true, guide: true, guideText: true } });
    return rows.map((row) => ({ slug: row.slug, name: row.name, guide: parseSizeGuide(row.guide), guideText: normalizeGuideText(row.guideText) }));
  }

  async brands(): Promise<BrandRecord[]> {
    const rows = await this.client.brand.findMany({ where: LIVE, orderBy: { position: "asc" } });
    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      logoDarkId: row.logoDarkId,
      logoLightId: row.logoLightId,
      bannerId: row.bannerId,
      showOnHome: row.showOnHome,
      seoTitle: row.seoTitle,
      seoDescription: row.seoDescription,
      seoImageId: row.seoImageId,
    }));
  }
}
