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

const NO_SEO = { seoTitle: null, seoDescription: null, seoImageId: null };

describe("redirects created when a slug changes, against PostgreSQL [BO-05.2] [BO-07.7]", () => {
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await disconnect();
  });

  it("redirects the old address of a product, in the same transaction as the save", async () => {
    const ref = await givenReferentials();
    const draft = aProductDraft({ brandId: ref.brand.id, seriesId: ref.series.id, sizeChartId: ref.chart.id, categoryIds: [ref.men.id, ref.tshirts.id], slug: "hoodie-noir" });
    const { productId } = await catalog.saveProduct.execute({ actor, productId: null, draft });

    await catalog.saveProduct.execute({ actor, productId, draft: { ...draft, slug: "hoodie-ltdd" } });

    expect(await seo.redirects.resolve("/store/produit/hoodie-noir")).toBe("/store/produit/hoodie-ltdd");
    expect(await seo.redirects.resolve("/store/produit/hoodie-ltdd")).toBeNull();

    await catalog.saveProduct.execute({ actor, productId, draft: { ...draft, slug: "hoodie-noir" } });
    expect(await seo.redirects.resolve("/store/produit/hoodie-noir")).toBeNull();
    expect(await seo.redirects.resolve("/store/produit/hoodie-ltdd")).toBe("/store/produit/hoodie-noir");
  });

  it("redirects a renamed brand, series, category and every category of a renamed type", async () => {
    const ref = await givenReferentials();

    await catalog.taxonomy((admin) =>
      admin.saveBrand(actor, ref.brand.id, { name: "LTDD", slug: "maison", description: "", links: [], showOnHome: false, status: "published", ...NO_SEO, logoLightId: null, logoDarkId: null, bannerId: null }),
    );
    await catalog.taxonomy((admin) =>
      admin.saveSeries(actor, ref.series.id, { brandId: ref.brand.id, name: "Bandeau", slug: "capsule", description: "", background: "dark", collection: null, featured: false, status: "published", ...NO_SEO, visualId: null }),
    );
    await catalog.taxonomy((admin) =>
      admin.saveCategoryType(actor, ref.audience.id, { name: "Public", slug: "audience", assignment: "multiple", required: false, showInFilters: true, showInMenu: false, showOnHome: false, status: "published" }),
    );
    await catalog.taxonomy((admin) =>
      admin.saveCategory(actor, ref.tshirts.id, { typeId: ref.tshirts.typeId, parentId: null, name: "T-shirts", slug: "tees", description: "", sizeChartId: null, showOnHome: false, showInMenu: true, status: "published", ...NO_SEO, imageId: null, bannerId: null }),
    );

    expect(await seo.redirects.resolve("/marques/ltdd")).toBe("/marques/maison");
    expect(await seo.redirects.resolve("/series/bandeau")).toBe("/series/capsule");
    expect(await seo.redirects.resolve("/store/public/hommes")).toBe("/store/audience/hommes");
    expect(await seo.redirects.resolve("/store/article/t-shirts")).toBe("/store/article/tees");
  });

  it("lists the redirects, newest first", async () => {
    await prisma.redirect.createMany({
      data: [
        { fromPath: "/a", toPath: "/b", origin: "manual", createdAt: new Date("2026-12-01T00:00:00Z") },
        { fromPath: "/c", toPath: "/d", origin: "automatic", createdAt: new Date("2026-12-02T00:00:00Z") },
      ],
    });
    expect((await seo.listRedirects()).map((redirect) => redirect.fromPath)).toEqual(["/c", "/a"]);
  });
});
