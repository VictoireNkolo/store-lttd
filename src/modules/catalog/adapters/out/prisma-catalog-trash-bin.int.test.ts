import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaCatalogTrashBin } from "./prisma-catalog-trash-bin";

async function clean() {
  await prisma.productCategory.deleteMany();
  await prisma.product.deleteMany();
  await prisma.series.deleteMany();
  await prisma.category.deleteMany();
  await prisma.categoryType.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.sizeChart.deleteMany();
  await prisma.color.deleteMany();
}

async function givenProduct(overrides: { deleted?: boolean; seriesDeleted?: boolean } = {}) {
  const chart = await prisma.sizeChart.create({ data: { slug: "adult", name: "Adultes", sizes: ["S"] } });
  const brand = await prisma.brand.create({ data: { name: "LTDD", slug: "ltdd" } });
  const series = await prisma.series.create({ data: { brandId: brand.id, name: "Bandeau", slug: "bandeau", deletedAt: overrides.seriesDeleted ? new Date() : null } });
  const type = await prisma.categoryType.create({ data: { name: "Public", slug: "public", assignment: "multiple" } });
  const category = await prisma.category.create({ data: { typeId: type.id, name: "Hommes", slug: "hommes" } });
  const product = await prisma.product.create({
    data: {
      ref: "T-01",
      slug: "t-shirt",
      name: "T-shirt",
      brandId: brand.id,
      seriesId: series.id,
      basePrice: 10_000,
      sizeChartId: chart.id,
      deletedAt: overrides.deleted ? new Date() : null,
      categories: { create: { categoryId: category.id } },
    },
  });
  return { product, series, category, type };
}

describe("PrismaCatalogTrashBin against PostgreSQL [BO-03.4]", () => {
  const bin = new PrismaCatalogTrashBin(prisma);
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await prisma.$disconnect();
  });

  it("trashes a product, lists it with its reference, and restores it", async () => {
    const { product } = await givenProduct();

    await bin.trashProduct(product.id, "user-1");
    expect((await bin.list()).map((item) => [item.kind, item.name, item.detail])).toEqual([["product", "T-shirt", "T-01"]]);
    expect(await bin.find("product", product.id)).not.toBeNull();

    await bin.restore("product", product.id, "user-1");
    expect(await bin.list()).toEqual([]);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).deletedAt).toBeNull();
  });

  it("does not find an item that is alive", async () => {
    const { product } = await givenProduct();

    expect(await bin.find("product", product.id)).toBeNull();
  });

  it("names the series that keeps a product in the trash", async () => {
    const { product } = await givenProduct({ deleted: true, seriesDeleted: true });

    expect(await bin.restoreBlocks("product", product.id)).toEqual([{ code: "seriesInTrash", name: "Bandeau" }]);
  });

  it("names the parent category and the type that keep a category in the trash", async () => {
    const type = await prisma.categoryType.create({ data: { name: "Type", slug: "type", assignment: "single", deletedAt: new Date() } });
    const parent = await prisma.category.create({ data: { typeId: type.id, name: "Parent", slug: "parent", deletedAt: new Date() } });
    const child = await prisma.category.create({ data: { typeId: type.id, parentId: parent.id, name: "Enfant", slug: "enfant", deletedAt: new Date() } });

    expect(await bin.restoreBlocks("category", child.id)).toEqual([
      { code: "parentInTrash", name: "Parent" },
      { code: "typeInTrash", name: "Type" },
    ]);
  });

  it("lets an item with nothing in the trash around it come back", async () => {
    const { series } = await givenProduct();
    await prisma.series.update({ where: { id: series.id }, data: { deletedAt: new Date() } });

    expect(await bin.restoreBlocks("series", series.id)).toEqual([]);
  });

  it("reports the facts of the publication check of a trashed product, with the required types of today", async () => {
    const { product, type } = await givenProduct();
    await prisma.categoryType.update({ where: { id: type.id }, data: { required: true } });
    await prisma.product.update({ where: { id: product.id }, data: { status: "published", deletedAt: new Date() } });

    const facts = await bin.productForPublication(product.id);

    expect(facts?.status).toBe("published");
    expect(facts?.candidate.imageCount).toBe(0);
    expect(facts?.candidate.categoryTypeIds).toEqual([type.id]);
    expect(await bin.requiredTypes()).toEqual([{ id: type.id, name: "Public" }]);
  });

  it("does not count a category that is itself in the trash", async () => {
    const { product, category } = await givenProduct();
    await prisma.category.update({ where: { id: category.id }, data: { deletedAt: new Date() } });

    expect((await bin.productForPublication(product.id))?.candidate.categoryTypeIds).toEqual([]);
  });

  it("restores a product hidden when asked to", async () => {
    const { product } = await givenProduct();
    await prisma.product.update({ where: { id: product.id }, data: { status: "published", deletedAt: new Date() } });

    await bin.restore("product", product.id, "user-1", { asHidden: true });

    const row = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect([row.status, row.deletedAt]).toEqual(["hidden", null]);
  });
});
