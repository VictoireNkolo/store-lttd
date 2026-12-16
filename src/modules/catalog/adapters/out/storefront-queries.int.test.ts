import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnect } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaStorefrontQueries } from "./prisma-storefront-queries";

async function clean() {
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
}

async function givenProducts() {
  const brand = await prisma.brand.create({ data: { name: "Le Temps De Dieu", slug: "ltdd", isPrimary: true } });
  const series = await prisma.series.create({ data: { name: "Bandeau", slug: "bandeau", brandId: brand.id } });
  const chart = await prisma.sizeChart.create({ data: { slug: "adult", name: "Adultes", sizes: ["S", "M"] } });
  const type = await prisma.categoryType.create({ data: { name: "Public", slug: "public", assignment: "multiple" } });
  const men = await prisma.category.create({ data: { name: "Hommes", slug: "hommes", typeId: type.id } });
  const color = await prisma.color.create({ data: { code: "noir", name: "Noir", hex: "#000000" } });
  const make = async (ref: string, name: string, status: "published" | "draft", extra: Record<string, unknown> = {}) => {
    const product = await prisma.product.create({
      data: { ref, slug: ref.toLowerCase(), name, brandId: brand.id, seriesId: series.id, basePrice: 10_000, sizeChartId: chart.id, status, categories: { create: { categoryId: men.id } }, colors: { create: { colorId: color.id, mediaIds: [] } }, ...extra },
    });
    await prisma.variant.create({ data: { productId: product.id, colorId: color.id, size: "M", sku: `${ref}-M`, stock: 3 } });
    return product;
  };
  await make("LTDD-HD-001", "Hoodie Cadran", "published");
  await make("LTDD-TS-001", "T-shirt Horloge", "published");
  await make("LTDD-TS-002", "T-shirt secret", "draft");
  await make("LTDD-TS-003", "T-shirt programmé", "published", { publishAt: new Date("2999-01-01T00:00:00Z") });
}

describe("storefront queries against PostgreSQL", () => {
  const queries = new PrismaStorefrontQueries(prisma);
  beforeEach(async () => {
    await clean();
    await givenProducts();
  });
  afterAll(async () => {
    await clean();
    await disconnect();
  });

  it("[FO-03] lists published products only, with their categories by type and variants", async () => {
    const entries = await queries.index(new Date("2026-12-12T00:00:00Z"));

    expect(entries.map((entry) => entry.ref).sort()).toEqual(["LTDD-HD-001", "LTDD-TS-001"]);
    expect(entries[0]?.categories).toEqual({ public: ["hommes"] });
    expect(entries[0]?.variants).toHaveLength(1);
  });

  it("[FO-03.4] finds a product whatever the case or the accents, by name or by reference", async () => {
    const names = async (term: string) => (await queries.search(term)).length;

    expect(await names("HOODIE")).toBe(1);
    expect(await names("hoodié")).toBe(1);
    expect(await names("cadran")).toBe(1);
    expect(await names("LTDD-TS-001")).toBe(1);
    expect(await names("t-shirt horloge")).toBe(1);
    expect(await names("introuvable")).toBe(0);
  });

  it("[FO-03.4] never returns a draft or a product scheduled in the future", async () => {
    expect(await queries.search("secret")).toEqual([]);
    expect(await queries.search("programmé")).toEqual([]);
  });

  it("[FO-04.4] reads a product by slug, nothing for a draft", async () => {
    expect((await queries.detail("ltdd-hd-001", new Date("2026-12-12T00:00:00Z")))?.name).toBe("Hoodie Cadran");
    expect(await queries.detail("ltdd-ts-002", new Date("2026-12-12T00:00:00Z"))).toBeNull();
  });

  it("[BO-03.5] reads a draft or a scheduled product by identifier for the preview, but never a deleted one", async () => {
    const draft = await prisma.product.findUniqueOrThrow({ where: { ref: "LTDD-TS-002" } });
    const scheduled = await prisma.product.findUniqueOrThrow({ where: { ref: "LTDD-TS-003" } });

    expect((await queries.detailForPreview(draft.id))?.name).toBe("T-shirt secret");
    expect((await queries.detailForPreview(scheduled.id))?.name).toBe("T-shirt programmé");

    await prisma.product.update({ where: { id: draft.id }, data: { deletedAt: new Date() } });
    expect(await queries.detailForPreview(draft.id)).toBeNull();
    expect(await queries.detailForPreview("unknown")).toBeNull();
  });
});
