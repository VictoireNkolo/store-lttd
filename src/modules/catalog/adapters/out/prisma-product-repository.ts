import type { Prisma, Product as PrismaProduct, ProductCategory } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { ProductDraft, ProductStatus, StoredVariant } from "../../application/product";
import type { NewVariant } from "../../application/variants";
import type { CatalogLookup, CategoryTypeRule, ProductRepository } from "../../ports/product-repository";
import { sanitizeRichDoc } from "@/shared/kernel/rich-text";

export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly client: TransactionClient) {}

  async findForPublication(productId: string) {
    const row = await this.client.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: {
        id: true,
        name: true,
        status: true,
        basePrice: true,
        colors: { select: { mediaIds: true } },
        categories: { select: { category: { select: { typeId: true } } } },
        variants: { select: { enabled: true, stock: true } },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      status: row.status,
      basePrice: row.basePrice,
      imageCount: row.colors.reduce((total, color) => total + color.mediaIds.length, 0),
      categoryTypeIds: [...new Set(row.categories.map((link) => link.category.typeId))],
      variants: row.variants,
    };
  }

  async findDraft(productId: string) {
    const row = await this.client.product.findFirst({ where: { id: productId, deletedAt: null }, include: { categories: true } });
    return row ? { ...toDraft(row), id: row.id, status: row.status } : null;
  }

  async refTaken(ref: string, exceptId?: string) {
    return (await this.client.product.count({ where: { ref, ...(exceptId ? { id: { not: exceptId } } : {}) } })) > 0;
  }

  async slugTaken(slug: string, exceptId?: string) {
    return (await this.client.product.count({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) } })) > 0;
  }

  async create(product: ProductDraft, actorId: string) {
    const row = await this.client.product.create({
      data: { ...toPrisma(product), createdBy: actorId, updatedBy: actorId, categories: { create: product.categoryIds.map((categoryId) => ({ categoryId })) } },
      select: { id: true },
    });
    return row.id;
  }

  async update(productId: string, product: ProductDraft, actorId: string) {
    await this.client.productCategory.deleteMany({ where: { productId } });
    await this.client.product.update({
      where: { id: productId },
      data: { ...toPrisma(product), updatedBy: actorId, categories: { create: product.categoryIds.map((categoryId) => ({ categoryId })) } },
    });
  }

  async setStatus(productId: string, status: ProductStatus, actorId: string) {
    await this.client.product.update({ where: { id: productId }, data: { status, updatedBy: actorId } });
  }

  findVariants(productId: string): Promise<StoredVariant[]> {
    return this.client.variant.findMany({
      where: { productId },
      select: { id: true, colorId: true, size: true, sku: true, stock: true, enabled: true, price: true },
    });
  }

  async updateVariant(variantId: string, changes: { stock: number; enabled: boolean } | { sku: string; price: number | null }) {
    await this.client.variant.update({ where: { id: variantId }, data: changes });
  }

  async skuTaken(sku: string, exceptVariantId: string) {
    return (await this.client.variant.count({ where: { sku, id: { not: exceptVariantId } } })) > 0;
  }

  async lockVariant(variantId: string) {
    await this.client.$queryRaw`SELECT "id" FROM "Variant" WHERE "id" = ${variantId} FOR UPDATE`;
  }

  async deleteVariant(variantId: string) {
    await this.client.variant.delete({ where: { id: variantId } });
  }

  async addVariants(productId: string, variants: NewVariant[]) {
    await this.client.variant.createMany({ data: variants.map((variant) => ({ ...variant, productId })), skipDuplicates: true });
  }

  async setColors(productId: string, colorIds: string[]) {
    const existing = await this.client.productColor.findMany({ where: { productId }, select: { colorId: true } });
    const toAdd = colorIds.filter((id) => !existing.some((color) => color.colorId === id));
    await this.client.productColor.createMany({
      data: toAdd.map((colorId, index) => ({ productId, colorId, position: existing.length + index })),
    });
  }

  findColorMedia(productId: string) {
    return this.client.productColor.findMany({ where: { productId }, orderBy: { position: "asc" }, select: { colorId: true, mediaIds: true } });
  }

  async setColorMedia(productId: string, colorId: string, mediaIds: string[]) {
    await this.client.productColor.update({ where: { productId_colorId: { productId, colorId } }, data: { mediaIds } });
  }

  async findSuggestionIds(productId: string) {
    const rows = await this.client.productSuggestion.findMany({ where: { productId }, select: { suggestedProductId: true }, orderBy: { position: "asc" } });
    return rows.map((row) => row.suggestedProductId);
  }

  // Runs inside the UnitOfWork of the use case: the list is replaced as a whole.
  async setSuggestions(productId: string, suggestedProductIds: string[]) {
    await this.client.productSuggestion.deleteMany({ where: { productId } });
    if (suggestedProductIds.length === 0) return;
    await this.client.productSuggestion.createMany({ data: suggestedProductIds.map((suggestedProductId, position) => ({ productId, suggestedProductId, position })) });
  }

  async publicationOf(ids: string[]) {
    if (ids.length === 0) return [];
    const rows = await this.client.product.findMany({ where: { id: { in: ids }, deletedAt: null }, select: { id: true, status: true } });
    return rows.map((row) => ({ id: row.id, published: row.status === "published" }));
  }
}

export class PrismaCatalogLookup implements CatalogLookup {
  constructor(private readonly client: TransactionClient) {}

  categoryTypes(): Promise<CategoryTypeRule[]> {
    return this.client.categoryType.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, assignment: true, required: true },
      orderBy: { position: "asc" },
    });
  }

  categoriesByIds(ids: string[]) {
    return this.client.category.findMany({ where: { id: { in: ids } }, select: { id: true, typeId: true } });
  }

  async seriesBrand(seriesId: string) {
    return (await this.client.series.findUnique({ where: { id: seriesId }, select: { brandId: true } }))?.brandId ?? null;
  }

  async sizesOfChart(sizeChartId: string) {
    return (await this.client.sizeChart.findUnique({ where: { id: sizeChartId }, select: { sizes: true } }))?.sizes ?? null;
  }

  colorsByIds(ids: string[]) {
    return this.client.color.findMany({ where: { id: { in: ids } }, select: { id: true, code: true }, orderBy: { position: "asc" } });
  }
}

function toDraft(row: PrismaProduct & { categories: ProductCategory[] }): ProductDraft {
  return {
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

function toPrisma(product: ProductDraft) {
  return {
    ref: product.ref,
    slug: product.slug,
    name: product.name,
    shortDescription: product.shortDescription,
    description: product.description as unknown as Prisma.InputJsonValue,
    brandId: product.brandId,
    seriesId: product.seriesId,
    attributes: product.attributes,
    basePrice: product.basePrice,
    sizeChartId: product.sizeChartId,
    availability: product.availability,
    newOverride: product.newOverride,
    bestSeller: product.bestSeller,
    staffPick: product.staffPick,
    publishAt: product.publishAt,
    lowStockThreshold: product.lowStockThreshold,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    seoImageId: product.seoImageId,
  };
}
