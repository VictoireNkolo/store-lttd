import type { PrismaClient } from "@prisma/client";
import { withTestDatabase } from "./content-db";

// Rows created by the catalog editor specs carry these prefixes; global-setup removes them before each run.
export const E2E_CATEGORY_PREFIX = "cat-e2e";
export const E2E_SIZE_CHART_PREFIX = "grille-e2e";

export async function removeCatalogFixtures(prisma: PrismaClient): Promise<void> {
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

export async function categoriesOfProduct(productId: string): Promise<string[]> {
  return withTestDatabase(async (prisma) => (await prisma.productCategory.findMany({ where: { productId }, select: { category: { select: { name: true } } } })).map((link) => link.category.name));
}
