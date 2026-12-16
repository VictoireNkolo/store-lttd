import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { RecordingSlugRedirects } from "@/modules/seo/testing/recording-slug-redirects";
import { InMemoryTaxonomyRepository } from "../testing/in-memory-taxonomy";
import { DeletionBlocked, InvalidCategoryParent, SlugAlreadyTaken } from "./catalog-errors";
import type { BrandInput, CategoryInput, CategoryTypeInput, SeriesInput } from "./taxonomy";
import type { ReferencedMediaKind } from "@/shared/kernel/media-references";
import { TaxonomyAdmin } from "./taxonomy-admin";

const actor = { userId: "user-1" };
const NO_SEO = { seoTitle: null, seoDescription: null, seoImageId: null };
const NO_CATEGORY_IMAGES = { imageId: null, bannerId: null };
const NO_BRAND_IMAGES = { logoLightId: null, logoDarkId: null, bannerId: null };
// Identifiers tell the double what the media is: "missing", "no-alt", "*.svg", "*.pdf", otherwise a raster image.
const kindOf = (id: string): ReferencedMediaKind => (id.endsWith(".svg") ? "svg" : id.endsWith(".pdf") ? "pdf" : "image");
const MEDIA = { usabilityOf: async (ids: string[]) => ids.filter((id) => id !== "missing").map((id) => ({ id, hasAlt: id !== "no-alt", kind: kindOf(id) })) };
const typeInput = (slug: string): CategoryTypeInput => ({
  name: slug,
  slug,
  assignment: "multiple",
  required: false,
  showInFilters: true,
  showInMenu: false,
  showOnHome: false,
  status: "published",
});
const categoryInput = (typeId: string, slug: string, parentId: string | null = null): CategoryInput => ({
  typeId,
  parentId,
  name: slug,
  slug,
  description: "",
  sizeChartId: null,
  showOnHome: false,
  showInMenu: true,
  status: "published",
  ...NO_SEO,
  ...NO_CATEGORY_IMAGES,
});
const brandInput = (slug: string): BrandInput => ({ name: slug, slug, description: "", links: [], showOnHome: false, status: "published", ...NO_SEO, ...NO_BRAND_IMAGES });
const seriesInput = (brandId: string, slug: string): SeriesInput => ({
  brandId,
  name: slug,
  slug,
  description: "",
  background: "dark",
  collection: null,
  featured: false,
  status: "published",
  ...NO_SEO,
  visualId: null,
});

describe("TaxonomyAdmin", () => {
  let taxonomy: InMemoryTaxonomyRepository;
  let auditLog: InMemoryAuditLog;
  let slugRedirects: RecordingSlugRedirects;
  let admin: TaxonomyAdmin;

  beforeEach(() => {
    taxonomy = new InMemoryTaxonomyRepository();
    auditLog = new InMemoryAuditLog();
    slugRedirects = new RecordingSlugRedirects();
    admin = new TaxonomyAdmin({ taxonomy, auditLog, slugRedirects, media: MEDIA });
  });

  it("[BO-05.1] creates a category type and records it", async () => {
    const id = await admin.saveCategoryType(actor, null, typeInput("occasion"));

    expect(await taxonomy.exists("categoryType", id)).toBe(true);
    expect(auditLog.entries[0]).toMatchObject({ action: "categoryType.created", module: "categories" });
  });

  it("refuses a slug already used, but a category slug only within its type", async () => {
    const audience = await admin.saveCategoryType(actor, null, typeInput("public"));
    const article = await admin.saveCategoryType(actor, null, typeInput("article"));
    await admin.saveCategory(actor, null, categoryInput(audience, "cross"));

    await expect(admin.saveCategoryType(actor, null, typeInput("public"))).rejects.toBeInstanceOf(SlugAlreadyTaken);
    await expect(admin.saveCategory(actor, null, categoryInput(audience, "cross"))).rejects.toBeInstanceOf(SlugAlreadyTaken);
    await expect(admin.saveCategory(actor, null, categoryInput(article, "cross"))).resolves.toBeDefined();
  });

  it("redirects the old address of a category, a brand and a series whose slug changes [BO-05.2] [BO-07.7]", async () => {
    const type = await admin.saveCategoryType(actor, null, typeInput("article"));
    const category = await admin.saveCategory(actor, null, categoryInput(type, "hauts"));
    await admin.saveCategory(actor, category, categoryInput(type, "tops"));
    const brand = await admin.saveBrand(actor, null, { ...brandInput("marque"), name: "Marque" });
    await admin.saveBrand(actor, brand, { ...brandInput("maison"), name: "Marque" });
    const series = await admin.saveSeries(actor, null, { ...seriesInput(brand, "serie"), name: "Serie" });
    await admin.saveSeries(actor, series, { ...seriesInput(brand, "capsule"), name: "Serie" });

    expect(slugRedirects.calls.filter((call) => call.previous !== null)).toEqual([
      { previous: { kind: "category", typeSlug: "article", slug: "hauts" }, current: { kind: "category", typeSlug: "article", slug: "tops" } },
      { previous: { kind: "brand", slug: "marque" }, current: { kind: "brand", slug: "maison" } },
      { previous: { kind: "series", slug: "serie" }, current: { kind: "series", slug: "capsule" } },
    ]);
  });

  it("redirects every category of a type when the slug of the type changes", async () => {
    const type = await admin.saveCategoryType(actor, null, typeInput("article"));
    await admin.saveCategory(actor, null, categoryInput(type, "hauts"));
    await admin.saveCategory(actor, null, categoryInput(type, "bas"));
    slugRedirects.calls.length = 0;

    await admin.saveCategoryType(actor, type, typeInput("vetements"));

    expect(slugRedirects.calls.map((call) => [call.previous, call.current])).toEqual([
      [{ kind: "category", typeSlug: "article", slug: "hauts" }, { kind: "category", typeSlug: "vetements", slug: "hauts" }],
      [{ kind: "category", typeSlug: "article", slug: "bas" }, { kind: "category", typeSlug: "vetements", slug: "bas" }],
    ]);
  });

  it("stores the SEO of a category, a brand and a series, and refuses a share image that is missing or without alternative text [BO-07 §6]", async () => {
    const type = await admin.saveCategoryType(actor, null, typeInput("article"));
    await expect(admin.saveCategory(actor, null, { ...categoryInput(type, "hauts"), seoImageId: "share" })).resolves.toBeDefined();
    await expect(admin.saveCategory(actor, null, { ...categoryInput(type, "bas"), seoImageId: "missing" })).rejects.toMatchObject({ code: "MEDIA_NOT_USABLE" });
    await expect(admin.saveCategory(actor, null, { ...categoryInput(type, "bas"), seoImageId: "no-alt" })).rejects.toMatchObject({ code: "MEDIA_NOT_USABLE" });
    await expect(admin.saveBrand(actor, null, { ...brandInput("m"), seoImageId: "missing" })).rejects.toMatchObject({ code: "MEDIA_NOT_USABLE" });
    await expect(admin.saveSeries(actor, null, { ...seriesInput(taxonomy.givenPrimaryBrand(), "s"), seoImageId: "no-alt" })).rejects.toMatchObject({ code: "MEDIA_NOT_USABLE" });
  });

  it("[BO-05] stores the tile and banner of a category, the logos and banner of a brand, the visual of a series", async () => {
    const type = await admin.saveCategoryType(actor, null, typeInput("article"));
    await admin.saveCategory(actor, null, { ...categoryInput(type, "hauts"), imageId: "tile", bannerId: "banner" });
    const brand = await admin.saveBrand(actor, null, { ...brandInput("maison"), logoLightId: "logo-light", logoDarkId: "logo-dark", bannerId: "brand-banner" });
    await admin.saveSeries(actor, null, { ...seriesInput(brand, "capsule"), visualId: "visual" });

    expect(auditLog.entries.find((entry) => entry.action === "category.created")?.after).toMatchObject({ imageId: "tile", bannerId: "banner" });
    expect(auditLog.entries.find((entry) => entry.action === "brand.created")?.after).toMatchObject({ logoLightId: "logo-light", logoDarkId: "logo-dark", bannerId: "brand-banner" });
    expect(auditLog.entries.find((entry) => entry.action === "series.created")?.after).toMatchObject({ visualId: "visual" });
  });

  it("[BO-05] removes an image when the field comes back empty", async () => {
    const type = await admin.saveCategoryType(actor, null, typeInput("article"));
    const category = await admin.saveCategory(actor, null, { ...categoryInput(type, "hauts"), imageId: "tile" });
    await admin.saveCategory(actor, category, categoryInput(type, "hauts"));

    expect(auditLog.entries.find((entry) => entry.action === "category.updated")?.after).toMatchObject({ imageId: null, bannerId: null });
  });

  it("[BO-10] journals the record before and after an update", async () => {
    const type = await admin.saveCategoryType(actor, null, typeInput("article"));
    const category = await admin.saveCategory(actor, null, { ...categoryInput(type, "hauts"), imageId: "tile" });
    await admin.saveCategory(actor, category, { ...categoryInput(type, "tops"), bannerId: "banner" });

    const created = auditLog.entries.find((entry) => entry.action === "category.created");
    const updated = auditLog.entries.find((entry) => entry.action === "category.updated");
    expect(created?.before).toBeUndefined();
    expect(updated?.before).toMatchObject({ slug: "hauts", imageId: "tile", bannerId: null });
    expect(updated?.after).toMatchObject({ slug: "tops", imageId: null, bannerId: "banner" });
  });

  it("[BO-10] journals the previous brand, series and referential on update", async () => {
    const brand = await admin.saveBrand(actor, null, { ...brandInput("maison"), logoDarkId: "logo.svg" });
    await admin.saveBrand(actor, brand, brandInput("maison"));
    const series = await admin.saveSeries(actor, null, { ...seriesInput(brand, "capsule"), visualId: "visual" });
    await admin.saveSeries(actor, series, seriesInput(brand, "capsule"));
    const color = await admin.saveColor(actor, null, { code: "noir", name: "Noir", hex: "#000000" });
    await admin.saveColor(actor, color, { code: "noir", name: "Noir profond", hex: "#000000" });

    const before = (action: string) => auditLog.entries.find((entry) => entry.action === action)?.before;
    expect(before("brand.updated")).toMatchObject({ logoDarkId: "logo.svg" });
    expect(before("series.updated")).toMatchObject({ visualId: "visual" });
    expect(before("color.updated")).toMatchObject({ name: "Noir" });
  });

  it("[BO-05 §4] stores the size guide of a size chart, trimmed, and journals it before and after", async () => {
    const chart = await admin.saveSizeChart(actor, null, { slug: "adult", name: "Adultes", sizes: ["S", "M"], guide: null, guideText: null });
    await admin.saveSizeChart(actor, chart, {
      slug: "adult",
      name: "Adultes",
      sizes: ["S", "M"],
      guide: { columns: ["S", "M"], rows: [{ label: " Poitrine (cm) ", values: ["88", "94"] }, { label: "", values: ["", ""] }] },
      guideText: null,
    });

    const updated = auditLog.entries.find((entry) => entry.action === "sizeChart.updated");
    expect(updated?.before).toMatchObject({ guide: null });
    expect(updated?.after).toMatchObject({ guide: { columns: ["S", "M"], rows: [{ label: "Poitrine (cm)", values: ["88", "94"] }] } });
    expect(await taxonomy.snapshot("sizeChart", chart)).toMatchObject({ guide: { rows: [{ label: "Poitrine (cm)" }] } });
  });

  it("[BO-05 §4] stores the free text of a guide sanitized, journals it before and after, and clears a blank text", async () => {
    const withText = {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Mesurez à plat.", marks: [{ type: "link", href: "javascript:alert(1)" }] }, { type: "script", text: "x" }] }],
    };
    const chart = await admin.saveSizeChart(actor, null, { slug: "one", name: "Taille unique", sizes: ["Unique"], guide: null, guideText: null });
    await admin.saveSizeChart(actor, chart, { slug: "one", name: "Taille unique", sizes: ["Unique"], guide: null, guideText: withText });

    const updated = auditLog.entries.find((entry) => entry.action === "sizeChart.updated");
    expect(updated?.before).toMatchObject({ guideText: null });
    expect(updated?.after).toMatchObject({ guideText: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Mesurez à plat." }] }] } });
    expect(JSON.stringify(updated?.after)).not.toContain("javascript:");

    await admin.saveSizeChart(actor, chart, { slug: "one", name: "Taille unique", sizes: ["Unique"], guide: null, guideText: { type: "doc", content: [{ type: "paragraph", content: [] }] } });
    expect(await taxonomy.snapshot("sizeChart", chart)).toMatchObject({ guideText: null });
  });

  it("[BO-05 §4] refuses a size guide whose row misses a value", async () => {
    await expect(
      admin.saveSizeChart(actor, null, { slug: "adult", name: "Adultes", sizes: ["S", "M"], guide: { columns: ["S", "M"], rows: [{ label: "Poitrine", values: ["88"] }] }, guideText: null }),
    ).rejects.toMatchObject({ code: "INVALID_SIZE_GUIDE" });
  });

  it("[BO-07 §5] accepts an SVG logo but refuses a PDF logo, and keeps photos for tiles, banners and visuals", async () => {
    await expect(admin.saveBrand(actor, null, { ...brandInput("svg"), logoLightId: "light.svg", logoDarkId: "dark.svg" })).resolves.toBeDefined();
    await expect(admin.saveBrand(actor, null, { ...brandInput("pdf"), logoDarkId: "logo.pdf" })).rejects.toMatchObject({ code: "MEDIA_NOT_USABLE", reason: "wrongKind" });
    await expect(admin.saveBrand(actor, null, { ...brandInput("banner"), bannerId: "banner.svg" })).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.saveBrand(actor, null, { ...brandInput("share"), seoImageId: "share.svg" })).rejects.toMatchObject({ reason: "wrongKind" });
    const type = await admin.saveCategoryType(actor, null, typeInput("article"));
    await expect(admin.saveCategory(actor, null, { ...categoryInput(type, "hauts"), imageId: "tile.svg" })).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.saveCategory(actor, null, { ...categoryInput(type, "bas"), bannerId: "banner.pdf" })).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.saveSeries(actor, null, { ...seriesInput(taxonomy.givenPrimaryBrand(), "s"), visualId: "visual.svg" })).rejects.toMatchObject({ reason: "wrongKind" });
  });

  it.each([
    ["category tile", { imageId: "missing" }],
    ["category banner", { bannerId: "no-alt" }],
  ] as const)("[BO-07 §5] refuses a %s that is missing or without alternative text", async (_label, images) => {
    const type = await admin.saveCategoryType(actor, null, typeInput("article"));

    await expect(admin.saveCategory(actor, null, { ...categoryInput(type, "hauts"), ...images })).rejects.toMatchObject({ code: "MEDIA_NOT_USABLE" });
    expect(await taxonomy.identifierTaken("category", "hauts", { typeId: type })).toBe(false);
  });

  it.each([
    ["light logo", { logoLightId: "no-alt" }],
    ["dark logo", { logoDarkId: "missing" }],
    ["banner", { bannerId: "no-alt" }],
  ] as const)("[BO-07 §5] refuses a brand %s that is missing or without alternative text", async (_label, images) => {
    await expect(admin.saveBrand(actor, null, { ...brandInput("maison"), ...images })).rejects.toMatchObject({ code: "MEDIA_NOT_USABLE" });
    expect(await taxonomy.identifierTaken("brand", "maison", {})).toBe(false);
  });

  it.each(["missing", "no-alt"])("[BO-07 §5] refuses a series visual that is %s", async (visualId) => {
    await expect(admin.saveSeries(actor, null, { ...seriesInput(taxonomy.givenPrimaryBrand(), "capsule"), visualId })).rejects.toMatchObject({ code: "MEDIA_NOT_USABLE" });
    expect(auditLog.entries).toHaveLength(0);
  });

  it("refuses a third level of category", async () => {
    const type = await admin.saveCategoryType(actor, null, typeInput("article"));
    const shoes = await admin.saveCategory(actor, null, categoryInput(type, "chaussures"));
    const sneakers = await admin.saveCategory(actor, null, categoryInput(type, "sneakers", shoes));

    await expect(admin.saveCategory(actor, null, categoryInput(type, "montantes", sneakers))).rejects.toBeInstanceOf(InvalidCategoryParent);
  });

  it.each([
    ["categoryType", { categoriesOfType: 4 }, "typeHasCategories"],
    ["category", { productsOfCategory: 12 }, "categoryHasProducts"],
    ["series", { productsOfSeries: 3 }, "seriesHasProducts"],
    ["color", { colorUsage: 9 }, "colorIsUsed"],
  ] as const)("[BO-05.7] blocks the deletion of a %s still in use", async (entity, usage, reason) => {
    const type = await admin.saveCategoryType(actor, null, typeInput("public"));
    const ids = {
      categoryType: type,
      category: await admin.saveCategory(actor, null, categoryInput(type, "hommes")),
      series: await taxonomy.saveSeries(null, { slug: "bandeau", name: "Bandeau" }),
      color: await taxonomy.saveColor(null, { code: "noir", name: "Noir" }),
    };
    taxonomy.usages.set(ids[entity], usage);

    await expect(admin.delete(actor, entity, ids[entity])).rejects.toEqual(new DeletionBlocked(reason, Object.values(usage)[0] ?? 0));
    expect(await taxonomy.exists(entity, ids[entity])).toBe(true);
  });

  describe("[BO-05.7] deletion of a category that has products", () => {
    let article: string;
    let hoodies: string;
    let sweats: string;

    beforeEach(async () => {
      article = await admin.saveCategoryType(actor, null, typeInput("article"));
      hoodies = await admin.saveCategory(actor, null, categoryInput(article, "hoodies"));
      sweats = await admin.saveCategory(actor, null, categoryInput(article, "sweats"));
      taxonomy.givenProducts(hoodies, ["p-1", "p-2"]);
      taxonomy.givenProducts(sweats, ["p-2"]);
      auditLog.entries.length = 0;
    });

    it("moves the products to a category of the same type, then deletes it, with both steps in the journal", async () => {
      const { reassigned } = await admin.deleteCategory(actor, hoodies, sweats);

      expect(reassigned).toBe(2);
      expect(await taxonomy.exists("category", hoodies)).toBe(false);
      expect(taxonomy.productsOf(sweats)).toEqual(["p-1", "p-2"]);
      expect(auditLog.entries.map((entry) => entry.action)).toEqual(["category.products_reassigned", "category.deleted"]);
      expect(auditLog.entries[0]).toMatchObject({ module: "categories", entityId: hoodies, before: { categoryId: hoodies, productIds: ["p-1", "p-2"] }, after: { categoryId: sweats } });
    });

    it("still refuses the deletion without a target category", async () => {
      await expect(admin.deleteCategory(actor, hoodies, null)).rejects.toEqual(new DeletionBlocked("categoryHasProducts", 2));
      expect(taxonomy.productsOf(hoodies)).toEqual(["p-1", "p-2"]);
    });

    it("refuses a target of another type, the category itself or an unknown one, and moves nothing", async () => {
      const audience = await admin.saveCategoryType(actor, null, typeInput("public"));
      const men = await admin.saveCategory(actor, null, categoryInput(audience, "hommes"));

      await expect(admin.deleteCategory(actor, hoodies, men)).rejects.toMatchObject({ code: "INVALID_REASSIGNMENT" });
      await expect(admin.deleteCategory(actor, hoodies, hoodies)).rejects.toMatchObject({ code: "INVALID_REASSIGNMENT" });
      await expect(admin.deleteCategory(actor, hoodies, "unknown")).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect(taxonomy.productsOf(hoodies)).toEqual(["p-1", "p-2"]);
    });
  });

  it("never deletes the primary brand LTDD", async () => {
    const ltdd = taxonomy.givenPrimaryBrand();

    await expect(admin.delete(actor, "brand", ltdd)).rejects.toEqual(new DeletionBlocked("brandIsPrimary", 1));
  });

  it("deletes an unused element and records it", async () => {
    const color = await taxonomy.saveColor(null, { code: "orange", name: "Orange" });

    await admin.delete(actor, "color", color);

    expect(await taxonomy.exists("color", color)).toBe(false);
    expect(auditLog.actions()).toEqual(["color.deleted"]);
  });
});
