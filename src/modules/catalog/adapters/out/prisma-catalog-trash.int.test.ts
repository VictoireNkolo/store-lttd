import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaCatalogTrash } from "./prisma-catalog-trash";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
const cutoff = () => daysAgo(30);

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

describe("PrismaCatalogTrash against PostgreSQL", () => {
  const trash = new PrismaCatalogTrash(prisma);
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await prisma.$disconnect();
  });

  it("[BO-03.4] purges a product with its variants and reports the media of its colors and of its share image", async () => {
    const chart = await prisma.sizeChart.create({ data: { slug: "adult", name: "Adultes", sizes: ["S"] } });
    const color = await prisma.color.create({ data: { code: "noir", name: "Noir", hex: "#000000" } });
    const brand = await prisma.brand.create({ data: { name: "LTDD", slug: "ltdd" } });
    const product = await prisma.product.create({
      data: {
        ref: "T-01",
        slug: "t-shirt",
        name: "T-shirt",
        brandId: brand.id,
        basePrice: 10_000,
        sizeChartId: chart.id,
        seoImageId: "share-image",
        deletedAt: daysAgo(40),
        colors: { create: { colorId: color.id, mediaIds: ["photo-1", "photo-2"] } },
        variants: { create: { colorId: color.id, size: "S", sku: "T-01-N-S" } },
      },
    });
    await prisma.product.create({ data: { ref: "T-02", slug: "live", name: "Live", brandId: brand.id, basePrice: 10_000, sizeChartId: chart.id } });
    await prisma.product.create({ data: { ref: "T-03", slug: "recent", name: "Recent", brandId: brand.id, basePrice: 10_000, sizeChartId: chart.id, deletedAt: daysAgo(5) } });

    const result = await trash.purgeDeletedBefore(cutoff());

    expect(result.purged).toBe(1);
    expect([...result.mediaIds].sort()).toEqual(["photo-1", "photo-2", "share-image"]);
    expect(await prisma.product.findUnique({ where: { id: product.id } })).toBeNull();
    expect(await prisma.variant.count({ where: { productId: product.id } })).toBe(0);
    expect(await prisma.product.count()).toBe(2);
  });

  it("empties a category tree one level per run, children first, never a parent that still has a child", async () => {
    const type = await prisma.categoryType.create({ data: { name: "Type", slug: "type", assignment: "single", deletedAt: daysAgo(60) } });
    const parent = await prisma.category.create({ data: { typeId: type.id, name: "Parent", slug: "parent", imageId: "parent-image", deletedAt: daysAgo(60) } });
    await prisma.category.create({ data: { typeId: type.id, parentId: parent.id, name: "Enfant", slug: "enfant", bannerId: "child-banner", deletedAt: daysAgo(60) } });

    const first = await trash.purgeDeletedBefore(cutoff());
    expect(first.purged).toBe(1);
    expect(first.mediaIds).toEqual(["child-banner"]);
    expect(await prisma.category.count()).toBe(1);
    expect(await prisma.categoryType.count()).toBe(1);

    // The parent has no child any more, and the type no category: both go in the second run.
    const second = await trash.purgeDeletedBefore(cutoff());
    expect(second).toEqual({ purged: 2, mediaIds: ["parent-image"] });
    expect(await prisma.categoryType.count()).toBe(0);
    expect((await trash.purgeDeletedBefore(cutoff())).purged).toBe(0);
  });

  it("keeps a trashed brand, series or category that a live product still depends on, then purges it once nothing does", async () => {
    const chart = await prisma.sizeChart.create({ data: { slug: "adult", name: "Adultes", sizes: ["S"] } });
    const brand = await prisma.brand.create({ data: { name: "Ancienne", slug: "ancienne", logoDarkId: "brand-logo", deletedAt: daysAgo(60) } });
    const series = await prisma.series.create({ data: { brandId: brand.id, name: "Série", slug: "serie", visualId: "series-visual", deletedAt: daysAgo(60) } });
    const product = await prisma.product.create({ data: { ref: "T-01", slug: "t-shirt", name: "T-shirt", brandId: brand.id, seriesId: series.id, basePrice: 10_000, sizeChartId: chart.id } });

    expect((await trash.purgeDeletedBefore(cutoff())).purged).toBe(0);
    expect(await prisma.brand.count()).toBe(1);
    expect(await prisma.series.count()).toBe(1);

    await prisma.product.delete({ where: { id: product.id } });
    const result = await trash.purgeDeletedBefore(cutoff());
    expect(result.purged).toBe(2);
    expect([...result.mediaIds].sort()).toEqual(["brand-logo", "series-visual"]);
    expect(await prisma.series.count()).toBe(0);
    expect(await prisma.brand.count()).toBe(0);
  });
});
