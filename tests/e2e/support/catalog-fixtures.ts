import type { PrismaClient } from "@prisma/client";
import { withTestDatabase } from "./content-db";

// Rows created by the catalog editor specs carry these prefixes; global-setup removes them before each run.
export const E2E_CATEGORY_PREFIX = "cat-e2e";
export const E2E_SIZE_CHART_PREFIX = "grille-e2e";

export const E2E_PRODUCT_PREFIX = "produit-e2e";

export async function removeCatalogFixtures(prisma: PrismaClient): Promise<void> {
  await prisma.product.deleteMany({ where: { slug: { startsWith: E2E_PRODUCT_PREFIX } } });
  const categories = await prisma.category.findMany({ where: { slug: { startsWith: E2E_CATEGORY_PREFIX } }, select: { id: true } });
  await prisma.productCategory.deleteMany({ where: { categoryId: { in: categories.map((category) => category.id) } } });
  await prisma.category.deleteMany({ where: { id: { in: categories.map((category) => category.id) } } });
  await prisma.sizeChart.deleteMany({ where: { slug: { startsWith: E2E_SIZE_CHART_PREFIX }, products: { none: {} }, categories: { none: {} } } });
}

// Two hidden categories of the "public" type (several choices per product) and one published product placed in the first.
export async function givenCategoryWithProduct(suffix: string): Promise<{ from: string; to: string; productName: string; productId: string }> {
  return withTestDatabase(async (prisma) => {
    const type = await prisma.categoryType.findUniqueOrThrow({ where: { slug: "public" } });
    const product = await prisma.product.findFirstOrThrow({ where: { status: "published", deletedAt: null }, orderBy: { ref: "asc" }, select: { id: true, name: true } });
    const create = (name: string) =>
      prisma.category.create({ data: { name, slug: `${E2E_CATEGORY_PREFIX}-${name.toLowerCase().replace(/\W+/g, "-")}`, typeId: type.id, status: "hidden", showInMenu: false, position: 900 } });
    const from = await create(`A ${suffix}`);
    const to = await create(`B ${suffix}`);
    await prisma.productCategory.create({ data: { productId: product.id, categoryId: from.id } });
    return { from: from.name, to: to.name, productName: product.name, productId: product.id };
  });
}

// A published product of its own (black, sizes S and M, 5 in stock each), copied from the first seeded product,
// so that editing it never changes what the other specs read.
export async function givenEditableProduct(suffix: string): Promise<{ id: string; slug: string; name: string; variants: { id: string; size: string }[] }> {
  return withTestDatabase(async (prisma) => {
    const model = await prisma.product.findFirstOrThrow({
      where: { status: "published", deletedAt: null, sizeChart: { slug: "adult" }, colors: { some: { mediaIds: { isEmpty: false } } } },
      orderBy: { ref: "asc" },
      include: { categories: true, colors: { orderBy: { position: "asc" }, take: 1 } },
    });
    const color = model.colors[0];
    if (!color) throw new Error("The seed has no product with a photo.");
    const slug = `${E2E_PRODUCT_PREFIX}-${suffix.toLowerCase()}`;
    const name = `Produit E2E ${suffix}`;
    const product = await prisma.product.create({
      data: {
        ref: `LTDD-E2E-${suffix.toUpperCase().replace(/[^A-Z0-9]/g, "")}`,
        slug,
        name,
        brandId: model.brandId,
        seriesId: model.seriesId,
        basePrice: 10_000,
        sizeChartId: model.sizeChartId,
        status: "published",
        position: 999,
        categories: { create: model.categories.map((link) => ({ categoryId: link.categoryId })) },
        colors: { create: [{ colorId: color.colorId, position: 0, mediaIds: color.mediaIds }] },
      },
    });
    const variants = [];
    for (const size of ["S", "M"]) {
      variants.push(await prisma.variant.create({ data: { productId: product.id, colorId: color.colorId, size, sku: `${product.ref}-${size}`, stock: 5 } }));
    }
    return { id: product.id, slug, name, variants: variants.map((variant) => ({ id: variant.id, size: variant.size })) };
  });
}

export async function variantsOf(productId: string) {
  return withTestDatabase((prisma) => prisma.variant.findMany({ where: { productId }, select: { id: true, size: true, sku: true, price: true }, orderBy: { size: "asc" } }));
}

export async function productOf(productId: string) {
  return withTestDatabase((prisma) => prisma.product.findUniqueOrThrow({ where: { id: productId }, select: { description: true, lowStockThreshold: true } }));
}

export async function fixedPricesOf(campaignName: string): Promise<Record<string, number>> {
  return withTestDatabase(async (prisma) => {
    const campaign = await prisma.campaign.findFirstOrThrow({ where: { name: campaignName }, select: { prices: { select: { itemId: true, price: true } } } });
    return Object.fromEntries(campaign.prices.map((row) => [row.itemId, row.price]));
  });
}

export async function categoriesOfProduct(productId: string): Promise<string[]> {
  return withTestDatabase(async (prisma) => (await prisma.productCategory.findMany({ where: { productId }, select: { category: { select: { name: true } } } })).map((link) => link.category.name));
}
