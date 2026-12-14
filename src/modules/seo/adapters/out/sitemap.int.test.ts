import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { catalog, disconnect, seo } from "@/composition-root";
import { aProductDraft } from "@/modules/catalog/testing/in-memory-catalog";
import { prisma } from "@/shared/persistence/prisma-client";

const actor = { userId: "integration-user" };

async function clean() {
  await prisma.redirect.deleteMany();
  await prisma.auditLogEntry.deleteMany();
  await prisma.variant.deleteMany();
  await prisma.productColor.deleteMany();
  await prisma.productCategory.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.categoryType.deleteMany();
  await prisma.series.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.sizeChart.deleteMany();
}

async function givenReferentials() {
  const brand = await prisma.brand.create({ data: { name: "Le Temps De Dieu", slug: "ltdd", isPrimary: true } });
  const series = await prisma.series.create({ data: { name: "Bandeau", slug: "bandeau", brandId: brand.id } });
  const chart = await prisma.sizeChart.create({ data: { slug: "adult", name: "Adultes", sizes: ["S", "M", "L"] } });
  const audience = await prisma.categoryType.create({ data: { name: "Public", slug: "public", assignment: "multiple", required: false } });
  const article = await prisma.categoryType.create({ data: { name: "Type d'article", slug: "article", assignment: "single", required: false } });
  const men = await prisma.category.create({ data: { name: "Hommes", slug: "hommes", typeId: audience.id } });
  const tshirts = await prisma.category.create({ data: { name: "T-shirts", slug: "t-shirts", typeId: article.id } });
  return { brand, series, chart, audience, men, tshirts };
}

describe("sitemap against PostgreSQL [commun/05 §2]", () => {
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await disconnect();
  });

  it("lists in the sitemap the published contents only, a scheduled product after its date [commun/05 §2]", async () => {
    const ref = await givenReferentials();
    await prisma.category.update({ where: { id: ref.tshirts.id }, data: { status: "draft" } });
    const base = aProductDraft({ brandId: ref.brand.id, seriesId: ref.series.id, sizeChartId: ref.chart.id, categoryIds: [ref.men.id, ref.tshirts.id] });
    const live = await catalog.saveProduct.execute({ actor, productId: null, draft: { ...base, ref: "R-LIVE", slug: "en-ligne" } });
    await catalog.saveProduct.execute({ actor, productId: null, draft: { ...base, ref: "R-DRAFT", slug: "brouillon" } });
    const scheduled = await catalog.saveProduct.execute({ actor, productId: null, draft: { ...base, ref: "R-LATER", slug: "bientot", publishAt: new Date("2099-01-01T00:00:00Z") } });
    await prisma.product.updateMany({ where: { id: { in: [live.productId, scheduled.productId] } }, data: { status: "published" } });

    const paths = (await seo.sitemap()).map((url) => url.path);

    expect(paths).toEqual(expect.arrayContaining(["/", "/store", "/series", "/store/produit/en-ligne", "/marques/ltdd", "/series/bandeau", "/store/public/hommes"]));
    expect(paths).not.toContain("/store/produit/brouillon");
    expect(paths).not.toContain("/store/produit/bientot");
    expect(paths).not.toContain("/store/article/t-shirts");
  });
});
