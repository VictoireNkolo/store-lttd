import { Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { AttributeInput, BrandInput, CategoryInput, CategoryTypeInput, ColorInput, SeriesInput, SizeChartInput, TaxonomyEntity } from "../../application/taxonomy";
import type { LocatedItem, StoredCategory, TaxonomyRepository, Usage } from "../../ports/taxonomy-repository";

const notDeleted = { deletedAt: null };

// Technical columns are not part of what an admin edits: they stay out of the journal.
const TECHNICAL = new Set(["id", "position", "isPrimary", "createdAt", "createdBy", "updatedAt", "updatedBy", "deletedAt"]);

function editable(row: Record<string, unknown> | null): Record<string, unknown> | null {
  return row ? Object.fromEntries(Object.entries(row).filter(([key]) => !TECHNICAL.has(key))) : null;
}

export class PrismaTaxonomyRepository implements TaxonomyRepository {
  constructor(private readonly client: TransactionClient) {}

  // Deleted rows still hold their unique slug in the database, so they count here.
  async identifierTaken(entity: TaxonomyEntity, identifier: string, scope: { typeId?: string; exceptId?: string }): Promise<boolean> {
    const except = scope.exceptId ? { id: { not: scope.exceptId } } : {};
    const db = this.client;
    switch (entity) {
      case "categoryType":
        return (await db.categoryType.count({ where: { slug: identifier, ...except } })) > 0;
      case "category":
        return (await db.category.count({ where: { slug: identifier, typeId: scope.typeId, ...except } })) > 0;
      case "brand":
        return (await db.brand.count({ where: { slug: identifier, ...except } })) > 0;
      case "series":
        return (await db.series.count({ where: { slug: identifier, ...except } })) > 0;
      case "color":
        return (await db.color.count({ where: { code: identifier, ...except } })) > 0;
      case "sizeChart":
        return (await db.sizeChart.count({ where: { slug: identifier, ...except } })) > 0;
      case "attribute":
        return (await db.attribute.count({ where: { key: identifier, ...except } })) > 0;
    }
  }

  async locations(entity: "categoryType" | "category" | "brand" | "series", id: string): Promise<LocatedItem[]> {
    const db = this.client;
    switch (entity) {
      case "categoryType": {
        const rows = await db.category.findMany({ where: { typeId: id, ...notDeleted }, select: { id: true, slug: true, type: { select: { slug: true } } } });
        return rows.map((row) => ({ id: row.id, location: { kind: "category", typeSlug: row.type.slug, slug: row.slug } }));
      }
      case "category": {
        const row = await db.category.findFirst({ where: { id, ...notDeleted }, select: { id: true, slug: true, type: { select: { slug: true } } } });
        return row ? [{ id: row.id, location: { kind: "category", typeSlug: row.type.slug, slug: row.slug } }] : [];
      }
      case "brand": {
        const row = await db.brand.findFirst({ where: { id, ...notDeleted }, select: { id: true, slug: true } });
        return row ? [{ id: row.id, location: { kind: "brand", slug: row.slug } }] : [];
      }
      case "series": {
        const row = await db.series.findFirst({ where: { id, ...notDeleted }, select: { id: true, slug: true } });
        return row ? [{ id: row.id, location: { kind: "series", slug: row.slug } }] : [];
      }
    }
  }

  findCategory(id: string): Promise<StoredCategory | null> {
    return this.client.category.findFirst({ where: { id, ...notDeleted }, select: { id: true, typeId: true, parentId: true, name: true, slug: true } });
  }

  findBrand(id: string) {
    return this.client.brand.findFirst({ where: { id, ...notDeleted }, select: { id: true, isPrimary: true, name: true } });
  }

  async exists(entity: TaxonomyEntity, id: string): Promise<boolean> {
    const db = this.client;
    switch (entity) {
      case "categoryType":
        return (await db.categoryType.count({ where: { id, ...notDeleted } })) > 0;
      case "category":
        return (await db.category.count({ where: { id, ...notDeleted } })) > 0;
      case "brand":
        return (await db.brand.count({ where: { id, ...notDeleted } })) > 0;
      case "series":
        return (await db.series.count({ where: { id, ...notDeleted } })) > 0;
      case "color":
        return (await db.color.count({ where: { id } })) > 0;
      case "sizeChart":
        return (await db.sizeChart.count({ where: { id } })) > 0;
      case "attribute":
        return (await db.attribute.count({ where: { id } })) > 0;
    }
  }

  async usage(entity: TaxonomyEntity, id: string): Promise<Partial<Usage>> {
    const db = this.client;
    const liveProduct = { product: notDeleted };
    switch (entity) {
      case "categoryType":
        return { categoriesOfType: await db.category.count({ where: { typeId: id, ...notDeleted } }) };
      case "category":
        return {
          childrenOfCategory: await db.category.count({ where: { parentId: id, ...notDeleted } }),
          productsOfCategory: await db.productCategory.count({ where: { categoryId: id, ...liveProduct } }),
        };
      case "brand":
        return {
          seriesOfBrand: await db.series.count({ where: { brandId: id, ...notDeleted } }),
          productsOfBrand: await db.product.count({ where: { brandId: id, ...notDeleted } }),
        };
      case "series":
        return { productsOfSeries: await db.product.count({ where: { seriesId: id, ...notDeleted } }) };
      case "color":
        return { colorUsage: (await db.productColor.count({ where: { colorId: id } })) + (await db.variant.count({ where: { colorId: id } })) };
      case "sizeChart":
        return { sizeChartUsage: (await db.product.count({ where: { sizeChartId: id } })) + (await db.category.count({ where: { sizeChartId: id } })) };
      case "attribute":
        return {};
    }
  }

  async snapshot(entity: TaxonomyEntity, id: string): Promise<Record<string, unknown> | null> {
    const db = this.client;
    const where = { id };
    switch (entity) {
      case "categoryType":
        return editable(await db.categoryType.findUnique({ where }));
      case "category":
        return editable(await db.category.findUnique({ where }));
      case "brand":
        return editable(await db.brand.findUnique({ where }));
      case "series":
        return editable(await db.series.findUnique({ where }));
      case "color":
        return editable(await db.color.findUnique({ where }));
      case "sizeChart":
        return editable(await db.sizeChart.findUnique({ where }));
      case "attribute":
        return editable(await db.attribute.findUnique({ where }));
    }
  }

  async saveCategoryType(id: string | null, input: CategoryTypeInput, actorId: string) {
    if (id) return (await this.client.categoryType.update({ where: { id }, data: { ...input, updatedBy: actorId }, select: { id: true } })).id;
    const position = (await this.client.categoryType.count()) + 1;
    return (await this.client.categoryType.create({ data: { ...input, position, createdBy: actorId, updatedBy: actorId }, select: { id: true } })).id;
  }

  async saveCategory(id: string | null, input: CategoryInput, actorId: string) {
    if (id) return (await this.client.category.update({ where: { id }, data: { ...input, updatedBy: actorId }, select: { id: true } })).id;
    const position = (await this.client.category.count({ where: { typeId: input.typeId } })) + 1;
    return (await this.client.category.create({ data: { ...input, position, createdBy: actorId, updatedBy: actorId }, select: { id: true } })).id;
  }

  async saveBrand(id: string | null, input: BrandInput, actorId: string) {
    if (id) return (await this.client.brand.update({ where: { id }, data: { ...input, updatedBy: actorId }, select: { id: true } })).id;
    const position = (await this.client.brand.count()) + 1;
    return (await this.client.brand.create({ data: { ...input, position, createdBy: actorId, updatedBy: actorId }, select: { id: true } })).id;
  }

  async saveSeries(id: string | null, input: SeriesInput, actorId: string) {
    if (id) return (await this.client.series.update({ where: { id }, data: { ...input, updatedBy: actorId }, select: { id: true } })).id;
    const position = (await this.client.series.count()) + 1;
    return (await this.client.series.create({ data: { ...input, position, createdBy: actorId, updatedBy: actorId }, select: { id: true } })).id;
  }

  async saveColor(id: string | null, input: ColorInput) {
    if (id) return (await this.client.color.update({ where: { id }, data: input, select: { id: true } })).id;
    const position = (await this.client.color.count()) + 1;
    return (await this.client.color.create({ data: { ...input, position }, select: { id: true } })).id;
  }

  async saveSizeChart(id: string | null, input: SizeChartInput) {
    const data = { ...input, guide: input.guide ?? Prisma.DbNull, guideText: input.guideText ? (input.guideText as unknown as Prisma.InputJsonValue) : Prisma.DbNull };
    if (id) return (await this.client.sizeChart.update({ where: { id }, data, select: { id: true } })).id;
    const position = (await this.client.sizeChart.count()) + 1;
    return (await this.client.sizeChart.create({ data: { ...data, position }, select: { id: true } })).id;
  }

  async saveAttribute(id: string | null, input: AttributeInput) {
    if (id) return (await this.client.attribute.update({ where: { id }, data: input, select: { id: true } })).id;
    const position = (await this.client.attribute.count()) + 1;
    return (await this.client.attribute.create({ data: { ...input, position }, select: { id: true } })).id;
  }

  // Products in the trash move too: once restored, they never point to a deleted category.
  async reassignProducts(fromCategoryId: string, toCategoryId: string): Promise<string[]> {
    const links = await this.client.productCategory.findMany({ where: { categoryId: fromCategoryId }, select: { productId: true }, orderBy: { productId: "asc" } });
    const productIds = links.map((link) => link.productId);
    if (productIds.length === 0) return [];
    await this.client.productCategory.createMany({ data: productIds.map((productId) => ({ productId, categoryId: toCategoryId })), skipDuplicates: true });
    await this.client.productCategory.deleteMany({ where: { categoryId: fromCategoryId } });
    return productIds;
  }

  async delete(entity: TaxonomyEntity, id: string, actorId: string): Promise<void> {
    const trashed = { deletedAt: new Date(), updatedBy: actorId };
    const db = this.client;
    switch (entity) {
      case "categoryType":
        await db.categoryType.update({ where: { id }, data: trashed });
        return;
      case "category":
        await db.category.update({ where: { id }, data: trashed });
        return;
      case "brand":
        await db.brand.update({ where: { id }, data: trashed });
        return;
      case "series":
        await db.series.update({ where: { id }, data: trashed });
        return;
      case "color":
        await db.color.delete({ where: { id } });
        return;
      case "sizeChart":
        await db.sizeChart.delete({ where: { id } });
        return;
      case "attribute":
        await db.attribute.delete({ where: { id } });
        return;
    }
  }

  async reorder(entity: TaxonomyEntity, orderedIds: string[]): Promise<void> {
    const db = this.client;
    for (const [index, id] of orderedIds.entries()) {
      const data = { position: index + 1 };
      if (entity === "categoryType") await db.categoryType.update({ where: { id }, data });
      else if (entity === "category") await db.category.update({ where: { id }, data });
      else if (entity === "brand") await db.brand.update({ where: { id }, data });
      else if (entity === "series") await db.series.update({ where: { id }, data });
      else if (entity === "color") await db.color.update({ where: { id }, data });
      else if (entity === "sizeChart") await db.sizeChart.update({ where: { id }, data });
      else await db.attribute.update({ where: { id }, data });
    }
  }
}
