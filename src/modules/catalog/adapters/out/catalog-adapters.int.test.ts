import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { catalog, disconnect, settings } from "@/composition-root";
import type { RichDoc } from "@/shared/kernel/rich-text";
import { prisma } from "@/shared/persistence/prisma-client";
import { CatalogItemNotFound, DeletionBlocked, ProductNotPublishable } from "../../application/catalog-errors";
import { aProductDraft } from "../../testing/in-memory-catalog";
import { PrismaCatalogDashboard } from "./prisma-catalog-dashboard";
import { PrismaCatalogMediaUsage } from "./prisma-media-usage";
import { PrismaStorefrontQueries } from "./prisma-storefront-queries";

const actor = { userId: "integration-user" };
const RICH: RichDoc = {
  type: "doc",
  content: [
    { type: "heading", level: 2, content: [{ type: "text", text: "Matière" }] },
    { type: "paragraph", content: [{ type: "text", text: "Coton", marks: [{ type: "bold" }] }] },
  ],
};
const MEDIA_PREFIX = "cat-int-";

async function cleanCatalog() {
  await prisma.auditLogEntry.deleteMany();
  await prisma.setting.deleteMany();
  settings.reader.invalidate();
  await prisma.media.deleteMany({ where: { id: { startsWith: MEDIA_PREFIX } } });
  await prisma.variant.deleteMany();
  await prisma.productColor.deleteMany();
  await prisma.productCategory.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.categoryType.deleteMany();
  await prisma.series.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.color.deleteMany();
  await prisma.sizeChart.deleteMany();
  await prisma.attribute.deleteMany();
}

async function givenReferentials() {
  const brand = await prisma.brand.create({ data: { name: "Le Temps De Dieu", slug: "ltdd", isPrimary: true } });
  const series = await prisma.series.create({ data: { name: "Bandeau", slug: "bandeau", brandId: brand.id } });
  const chart = await prisma.sizeChart.create({ data: { slug: "adult", name: "Adultes", sizes: ["S", "M", "L"] } });
  const audience = await prisma.categoryType.create({ data: { name: "Public", slug: "public", assignment: "multiple", required: true } });
  const article = await prisma.categoryType.create({ data: { name: "Type d'article", slug: "article", assignment: "single", required: true } });
  const men = await prisma.category.create({ data: { name: "Hommes", slug: "hommes", typeId: audience.id } });
  const tshirts = await prisma.category.create({ data: { name: "T-shirts", slug: "t-shirts", typeId: article.id } });
  const black = await prisma.color.create({ data: { code: "noir", name: "Noir", hex: "#0B0B0C", position: 1 } });
  const green = await prisma.color.create({ data: { code: "vert", name: "Vert", hex: "#007A5E", position: 2 } });
  return { brand, series, chart, men, tshirts, black, green };
}

describe("catalog adapters against PostgreSQL", () => {
  beforeEach(cleanCatalog);
  afterAll(async () => {
    await cleanCatalog();
    await disconnect();
  });

  it("saves a product with its categories, generates variants and updates the stock", async () => {
    const ref = await givenReferentials();
    const { productId } = await catalog.saveProduct.execute({
      actor,
      productId: null,
      draft: aProductDraft({ brandId: ref.brand.id, seriesId: ref.series.id, sizeChartId: ref.chart.id, categoryIds: [ref.men.id, ref.tshirts.id], description: RICH, lowStockThreshold: 4 }),
    });

    const { created } = await catalog.generateProductVariants.execute({ actor, productId, colorIds: [ref.black.id, ref.green.id] });
    const grid = await catalog.queries.stockGrid(productId);
    const blackM = grid?.cells.find((cell) => cell.colorId === ref.black.id && cell.size === "M");
    await catalog.updateVariantStock.execute({ actor, productId, variantId: blackM?.variantId ?? "", stock: 5, enabled: true });

    expect(created).toBe(6);
    expect(grid?.colors.map((color) => color.name)).toEqual(["Noir", "Vert"]);
    expect(blackM?.sku).toBe("LTDD-TS-001-NOIR-M");
    expect(await prisma.variant.findUniqueOrThrow({ where: { id: blackM?.variantId } })).toMatchObject({ stock: 5 });
    expect(await catalog.queries.productForEditor(productId)).toMatchObject({ description: RICH, lowStockThreshold: 4 });

    const again = await catalog.generateProductVariants.execute({ actor, productId, colorIds: [ref.black.id, ref.green.id] });
    expect(again.created).toBe(0);
    expect(await prisma.variant.findUniqueOrThrow({ where: { id: blackM?.variantId } })).toMatchObject({ stock: 5 });
  });

  it("[BO-05.4] refuses the publication of a product without image, even called directly", async () => {
    const ref = await givenReferentials();
    const { productId } = await catalog.saveProduct.execute({
      actor,
      productId: null,
      draft: aProductDraft({ brandId: ref.brand.id, seriesId: ref.series.id, sizeChartId: ref.chart.id, categoryIds: [ref.men.id, ref.tshirts.id] }),
    });

    await expect(catalog.changeProductStatus.execute({ actor, productId, status: "published" })).rejects.toBeInstanceOf(ProductNotPublishable);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: productId } })).status).toBe("draft");
  });

  it("lists products with search, category filter and low stock filter", async () => {
    const ref = await givenReferentials();
    const base = { brandId: ref.brand.id, seriesId: ref.series.id, sizeChartId: ref.chart.id };
    const { productId: first } = await catalog.saveProduct.execute({ actor, productId: null, draft: aProductDraft({ ...base, categoryIds: [ref.men.id, ref.tshirts.id] }) });
    await catalog.saveProduct.execute({ actor, productId: null, draft: aProductDraft({ ...base, ref: "LTDD-HD-002", slug: "veste", name: "Veste Bandeau", categoryIds: [ref.men.id] }) });
    await catalog.generateProductVariants.execute({ actor, productId: first, colorIds: [ref.black.id] });

    const byName = await catalog.queries.listProducts({ search: "veste", page: 1 });
    const byRef = await catalog.queries.listProducts({ search: "ts-001", page: 1 });
    const byCategory = await catalog.queries.listProducts({ categoryId: ref.tshirts.id, page: 1 });
    const lowStock = await catalog.queries.listProducts({ lowStockOnly: true, page: 1 });

    expect(byName.items.map((item) => item.ref)).toEqual(["LTDD-HD-002"]);
    expect(byRef.items.map((item) => item.ref)).toEqual(["LTDD-TS-001"]);
    expect(byCategory.total).toBe(1);
    expect(lowStock.items.map((item) => item.ref)).toEqual(["LTDD-TS-001"]);
    expect(lowStock.items[0]).toMatchObject({ totalStock: 0, soldOutCount: 3, seriesName: "Bandeau" });
  });
  it("[BO-10.1] reads the low-stock threshold from the Commerce setting, at every query", async () => {
    const ref = await givenReferentials();
    const { productId } = await catalog.saveProduct.execute({
      actor,
      productId: null,
      draft: aProductDraft({ brandId: ref.brand.id, seriesId: ref.series.id, sizeChartId: ref.chart.id, categoryIds: [ref.men.id, ref.tshirts.id] }),
    });
    await catalog.generateProductVariants.execute({ actor, productId, colorIds: [ref.black.id] });
    const grid = await catalog.queries.stockGrid(productId);
    const variantId = grid?.cells.find((cell) => cell.size === "M")?.variantId ?? "";
    await catalog.updateVariantStock.execute({ actor, productId, variantId, stock: 4, enabled: true });

    const before = await catalog.queries.listProducts({ page: 1 });
    await settings.save({ userId: "integration-user", isSuperAdmin: false }, "commerce", { currency: "FCFA", referencePrefix: "CMD", requestExpirationDays: 7, lowStockThreshold: 5 });
    const after = await catalog.queries.listProducts({ page: 1 });

    expect(before.items[0]?.lowStockCount).toBe(0);
    expect(after.items[0]?.lowStockCount).toBe(1);
  });

  it("[BO-05 §7] applies the low-stock threshold of a product before the Commerce setting, in the list and on the dashboard", async () => {
    const ref = await givenReferentials();
    const base = { brandId: ref.brand.id, seriesId: ref.series.id, sizeChartId: ref.chart.id, categoryIds: [ref.men.id, ref.tshirts.id] };
    const { productId: own } = await catalog.saveProduct.execute({ actor, productId: null, draft: aProductDraft({ ...base, lowStockThreshold: 6 }) });
    const { productId: setting } = await catalog.saveProduct.execute({ actor, productId: null, draft: aProductDraft({ ...base, ref: "LTDD-TS-002", slug: "second" }) });
    for (const productId of [own, setting]) {
      await catalog.generateProductVariants.execute({ actor, productId, colorIds: [ref.black.id] });
      await prisma.variant.updateMany({ where: { productId }, data: { stock: 5 } });
    }

    const list = await catalog.queries.listProducts({ page: 1 });
    const lowStock = await catalog.queries.listProducts({ lowStockOnly: true, page: 1 });
    const dashboard = await new PrismaCatalogDashboard(prisma).summary(2, 10);

    expect(list.items.find((item) => item.id === own)?.lowStockCount).toBe(3);
    expect(list.items.find((item) => item.id === setting)?.lowStockCount).toBe(0);
    expect(lowStock.items.map((item) => item.id)).toEqual([own]);
    expect(dashboard.lowStockVariants).toBe(3);
    expect(new Set(dashboard.alerts.map((alert) => alert.productId))).toEqual(new Set([own]));
  });

  it("[BO-05.7] counts usages, moves contents to the trash and scopes category slugs to their type", async () => {
    const ref = await givenReferentials();
    await catalog.saveProduct.execute({
      actor,
      productId: null,
      draft: aProductDraft({ brandId: ref.brand.id, seriesId: ref.series.id, sizeChartId: ref.chart.id, categoryIds: [ref.men.id, ref.tshirts.id] }),
    });

    await expect(catalog.taxonomy((admin) => admin.delete(actor, "series", ref.series.id))).rejects.toBeInstanceOf(DeletionBlocked);
    await expect(catalog.taxonomy((admin) => admin.delete(actor, "categoryType", ref.men.typeId))).rejects.toBeInstanceOf(DeletionBlocked);

    const occasion = await catalog.taxonomy((admin) =>
      admin.saveCategoryType(actor, null, { name: "Occasion", slug: "occasion", assignment: "single", required: false, showInFilters: true, showInMenu: false, showOnHome: false, status: "published" }),
    );
    await catalog.taxonomy((admin) =>
      admin.saveCategory(actor, null, { typeId: occasion, parentId: null, name: "Hommes", slug: "hommes", description: "", sizeChartId: null, showOnHome: false, showInMenu: true, status: "published", seoTitle: null, seoDescription: null, seoImageId: null, imageId: null, bannerId: null }),
    );
    const unusedSeries = await catalog.taxonomy((admin) =>
      admin.saveSeries(actor, null, { brandId: ref.brand.id, name: "Le Temps Coule", slug: "le-temps-coule", description: "", background: "light", collection: null, featured: false, status: "published", seoTitle: null, seoDescription: null, seoImageId: null, visualId: null }),
    );
    await catalog.taxonomy((admin) => admin.delete(actor, "series", unusedSeries));

    expect((await prisma.series.findUniqueOrThrow({ where: { id: unusedSeries } })).deletedAt).toBeInstanceOf(Date);
    expect((await catalog.taxonomyQueries.taxonomyLists()).series.map((series) => series.slug)).toEqual(["bandeau"]);
    expect(await prisma.category.count({ where: { slug: "hommes" } })).toBe(2);
  });

  it("[BO-05.7] moves the products of a deleted category to another one of its type, in one transaction with the journal", async () => {
    const ref = await givenReferentials();
    const polos = await prisma.category.create({ data: { name: "Polos", slug: "polos", typeId: ref.tshirts.typeId } });
    const base = { brandId: ref.brand.id, seriesId: ref.series.id, sizeChartId: ref.chart.id };
    const { productId: first } = await catalog.saveProduct.execute({ actor, productId: null, draft: aProductDraft({ ...base, categoryIds: [ref.men.id, ref.tshirts.id] }) });
    const { productId: second } = await catalog.saveProduct.execute({ actor, productId: null, draft: aProductDraft({ ...base, ref: "LTDD-TS-002", slug: "second", categoryIds: [ref.men.id, ref.tshirts.id] }) });

    await expect(catalog.taxonomy((admin) => admin.deleteCategory(actor, ref.tshirts.id, ref.men.id))).rejects.toMatchObject({ code: "INVALID_REASSIGNMENT" });
    const { reassigned } = await catalog.taxonomy((admin) => admin.deleteCategory(actor, ref.tshirts.id, polos.id));

    expect(reassigned).toBe(2);
    expect((await prisma.productCategory.findMany({ where: { categoryId: polos.id }, orderBy: { productId: "asc" } })).map((link) => link.productId)).toEqual([first, second].sort());
    expect(await prisma.productCategory.count({ where: { categoryId: ref.tshirts.id } })).toBe(0);
    expect((await prisma.category.findUniqueOrThrow({ where: { id: ref.tshirts.id } })).deletedAt).toBeInstanceOf(Date);
    expect((await prisma.auditLogEntry.findMany({ where: { entityId: ref.tshirts.id }, orderBy: { createdAt: "asc" } })).map((entry) => entry.action)).toEqual([
      "category.products_reassigned",
      "category.deleted",
    ]);
  });

  it("[BO-05 §4] saves the size guide of a size chart, reads it back in the admin and on the storefront, and clears it", async () => {
    const ref = await givenReferentials();
    const guide = { columns: ["S", "M", "L"], rows: [{ label: "Poitrine (cm)", values: ["88", "94", "100"] }] };
    const text = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Mesurez à plat." }] }] };
    const save = (value: typeof guide | null, guideText: unknown = null) =>
      catalog.taxonomy((admin) => admin.saveSizeChart(actor, ref.chart.id, { slug: "adult", name: "Adultes", sizes: ["S", "M", "L"], guide: value, guideText }));

    await save(guide, text);
    expect((await catalog.taxonomyQueries.taxonomyLists()).sizeCharts[0]).toMatchObject({ slug: "adult", guide, guideText: text });
    expect(await new PrismaStorefrontQueries(prisma).sizeCharts()).toEqual([{ slug: "adult", name: "Adultes", guide, guideText: text }]);

    await save(null);
    const stored = await prisma.sizeChart.findUniqueOrThrow({ where: { id: ref.chart.id } });
    expect(stored.guide).toBeNull();
    expect(stored.guideText).toBeNull();
  });

  describe("media of the products", () => {
    const aMedia = (id: string, alt: string) => prisma.media.create({ data: { id: `${MEDIA_PREFIX}${id}`, originalName: `${id}.jpg`, mime: "image/jpeg", sizeKb: 1, alt } });

    async function givenProductWithColors() {
      const ref = await givenReferentials();
      const { productId } = await catalog.saveProduct.execute({
        actor,
        productId: null,
        draft: aProductDraft({ brandId: ref.brand.id, seriesId: ref.series.id, sizeChartId: ref.chart.id, categoryIds: [ref.men.id, ref.tshirts.id] }),
      });
      await catalog.generateProductVariants.execute({ actor, productId, colorIds: [ref.black.id, ref.green.id] });
      return { ref, productId };
    }

    it("[BO-05.4] stores the ordered images of a color, which lets an admin-created product be published", async () => {
      const { ref, productId } = await givenProductWithColors();
      const front = await aMedia("front", "Face");
      const back = await aMedia("back", "Dos");
      const grid = await catalog.queries.stockGrid(productId);
      const variant = grid?.cells.find((cell) => cell.colorId === ref.black.id && cell.size === "M");
      await catalog.updateVariantStock.execute({ actor, productId, variantId: variant?.variantId ?? "", stock: 4, enabled: true });

      await expect(catalog.changeProductStatus.execute({ actor, productId, status: "published" })).rejects.toBeInstanceOf(ProductNotPublishable);
      await catalog.setProductColorMedia.execute({ actor, productId, colorId: ref.black.id, mediaIds: [back.id, front.id] });
      await catalog.changeProductStatus.execute({ actor, productId, status: "published" });

      const editor = await catalog.queries.productForEditor(productId);
      expect(editor?.colorMedia).toEqual([
        { colorId: ref.black.id, name: "Noir", hex: "#0B0B0C", mediaIds: [back.id, front.id] },
        { colorId: ref.green.id, name: "Vert", hex: expect.any(String), mediaIds: [] },
      ]);
      expect(editor?.status).toBe("published");
    });

    it("refuses an image without alternative text or unknown, and a color the product does not have", async () => {
      const { ref, productId } = await givenProductWithColors();
      const bare = await aMedia("bare", "");

      await expect(catalog.setProductColorMedia.execute({ actor, productId, colorId: ref.black.id, mediaIds: [bare.id] })).rejects.toMatchObject({ reason: "missingAlt" });
      await expect(catalog.setProductColorMedia.execute({ actor, productId, colorId: ref.black.id, mediaIds: ["ghost"] })).rejects.toMatchObject({ reason: "missing" });
      await expect(catalog.setProductColorMedia.execute({ actor, productId, colorId: "other-color", mediaIds: [] })).rejects.toBeInstanceOf(CatalogItemNotFound);
    });

    it("[BO-07.6] reports where a media is used: photos by color, brand logos, series visuals, category images", async () => {
      const { ref, productId } = await givenProductWithColors();
      const photo = await aMedia("photo", "Photo");
      const logo = await aMedia("logo", "Logo");
      const visual = await aMedia("visual", "Visuel");
      const unused = await aMedia("unused", "Libre");
      await catalog.setProductColorMedia.execute({ actor, productId, colorId: ref.green.id, mediaIds: [photo.id] });
      await prisma.brand.update({ where: { id: ref.brand.id }, data: { logoDarkId: logo.id } });
      await prisma.series.update({ where: { id: ref.series.id }, data: { visualId: visual.id } });
      await prisma.category.update({ where: { id: ref.men.id }, data: { bannerId: photo.id } });

      const usages = await new PrismaCatalogMediaUsage(prisma).usagesOf([photo.id, logo.id, visual.id, unused.id]);
      const summary = usages.map((usage) => `${usage.mediaId.replace(MEDIA_PREFIX, "")}:${usage.entityType}:${usage.field}`).sort();

      expect(summary).toEqual(["logo:brand:logoDark", "photo:category:banner", "photo:product:colorImages", "visual:series:visual"]);
      expect(usages.find((usage) => usage.entityType === "product")).toMatchObject({ entityId: productId, entityName: "T-shirt Main du Temps", href: `/admin/produits/${productId}`, module: "catalog" });
      expect(await new PrismaCatalogMediaUsage(prisma).usagesOf([])).toEqual([]);
    });

    it("[BO-05] saves then removes the images of a category, a brand and a series, and refuses one without alternative text", async () => {
      const ref = await givenReferentials();
      const tile = await aMedia("tile", "Tuile");
      const banner = await aMedia("banner", "Bannière");
      const logo = await aMedia("logo", "Logo");
      const visual = await aMedia("visual", "Visuel");
      const bare = await aMedia("bare", "");
      const seo = { seoTitle: null, seoDescription: null, seoImageId: null };
      const category = (images: { imageId: string | null; bannerId: string | null }) =>
        catalog.taxonomy((admin) =>
          admin.saveCategory(actor, ref.men.id, { typeId: ref.men.typeId, parentId: null, name: "Hommes", slug: "hommes", description: "", sizeChartId: null, showOnHome: true, showInMenu: true, status: "published", ...seo, ...images }),
        );
      const brand = (images: { logoLightId: string | null; logoDarkId: string | null; bannerId: string | null }) =>
        catalog.taxonomy((admin) => admin.saveBrand(actor, ref.brand.id, { name: "Le Temps De Dieu", slug: "ltdd", description: "", links: [], showOnHome: true, status: "published", ...seo, ...images }));
      const series = (visualId: string | null) =>
        catalog.taxonomy((admin) =>
          admin.saveSeries(actor, ref.series.id, { brandId: ref.brand.id, name: "Bandeau", slug: "bandeau", description: "", background: "dark", collection: null, featured: true, status: "published", ...seo, visualId }),
        );

      await category({ imageId: tile.id, bannerId: banner.id });
      await brand({ logoLightId: logo.id, logoDarkId: logo.id, bannerId: banner.id });
      await series(visual.id);
      let lists = await catalog.taxonomyQueries.taxonomyLists();
      expect(lists.categories.find((item) => item.id === ref.men.id)).toMatchObject({ imageId: tile.id, bannerId: banner.id });
      expect(lists.brands[0]).toMatchObject({ logoLightId: logo.id, logoDarkId: logo.id, bannerId: banner.id });
      expect(lists.series[0]).toMatchObject({ visualId: visual.id });

      await category({ imageId: null, bannerId: null });
      await brand({ logoLightId: null, logoDarkId: logo.id, bannerId: null });
      await series(null);
      lists = await catalog.taxonomyQueries.taxonomyLists();
      expect(lists.categories.find((item) => item.id === ref.men.id)).toMatchObject({ imageId: null, bannerId: null });
      expect(lists.brands[0]).toMatchObject({ logoLightId: null, logoDarkId: logo.id, bannerId: null });
      expect(lists.series[0]).toMatchObject({ visualId: null });
      expect(await new PrismaCatalogMediaUsage(prisma).usagesOf([tile.id, banner.id, visual.id])).toEqual([]);

      await expect(series(bare.id)).rejects.toMatchObject({ reason: "missingAlt" });
      await expect(category({ imageId: "ghost", bannerId: null })).rejects.toMatchObject({ reason: "missing" });
      expect((await prisma.series.findUniqueOrThrow({ where: { id: ref.series.id } })).visualId).toBeNull();
    });

    it("[BO-07 §5] accepts an SVG logo, refuses a PDF logo and an SVG banner; journals the brand before and after", async () => {
      const ref = await givenReferentials();
      const svg = await prisma.media.create({ data: { id: `${MEDIA_PREFIX}logo-svg`, originalName: "logo.svg", mime: "image/svg+xml", sizeKb: 1, alt: "Logo LTDD" } });
      const pdf = await prisma.media.create({ data: { id: `${MEDIA_PREFIX}logo-pdf`, originalName: "logo.pdf", mime: "application/pdf", sizeKb: 1, alt: "Logo LTDD" } });
      const brand = (images: { logoLightId: string | null; logoDarkId: string | null; bannerId: string | null }) =>
        catalog.taxonomy((admin) =>
          admin.saveBrand(actor, ref.brand.id, { name: "Le Temps De Dieu", slug: "ltdd", description: "", links: [], showOnHome: true, status: "published", seoTitle: null, seoDescription: null, seoImageId: null, ...images }),
        );

      await brand({ logoLightId: svg.id, logoDarkId: svg.id, bannerId: null });
      await expect(brand({ logoLightId: pdf.id, logoDarkId: null, bannerId: null })).rejects.toMatchObject({ reason: "wrongKind" });
      await expect(brand({ logoLightId: null, logoDarkId: null, bannerId: svg.id })).rejects.toMatchObject({ reason: "wrongKind" });
      await brand({ logoLightId: null, logoDarkId: svg.id, bannerId: null });

      const updates = await prisma.auditLogEntry.findMany({ where: { action: "brand.updated", entityId: ref.brand.id }, orderBy: { createdAt: "asc" } });
      expect(updates).toHaveLength(2);
      expect(updates[0]?.before).toMatchObject({ slug: "ltdd", logoLightId: null, logoDarkId: null });
      expect(updates[1]?.before).toMatchObject({ logoLightId: svg.id, logoDarkId: svg.id });
      expect(updates[1]?.after).toMatchObject({ logoLightId: null, logoDarkId: svg.id });
      expect(updates[1]?.before).not.toHaveProperty("updatedAt");
    });
  });
});
