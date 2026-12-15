import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaCatalogWatch } from "./prisma-catalog-watch";

const NOW = new Date("2026-12-15T10:00:00Z");

async function clean() {
  await prisma.product.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.sizeChart.deleteMany();
}

describe("PrismaCatalogWatch against PostgreSQL [BO-04 §3]", () => {
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await prisma.$disconnect();
  });

  it("counts the drafts and the publications scheduled in the future, and nothing deleted", async () => {
    const chart = await prisma.sizeChart.create({ data: { slug: "adult", name: "Adultes", sizes: ["S"] } });
    const brand = await prisma.brand.create({ data: { name: "LTDD", slug: "ltdd" } });
    const base = { brandId: brand.id, sizeChartId: chart.id, basePrice: 1000 };
    await prisma.product.create({ data: { ...base, ref: "A", slug: "a", name: "A", status: "draft" } });
    await prisma.product.create({ data: { ...base, ref: "B", slug: "b", name: "B", status: "draft", deletedAt: NOW } });
    await prisma.product.create({ data: { ...base, ref: "C", slug: "c", name: "C", status: "published", publishAt: new Date("2026-12-20T00:00:00Z") } });
    await prisma.product.create({ data: { ...base, ref: "D", slug: "d", name: "D", status: "published", publishAt: new Date("2026-12-01T00:00:00Z") } });

    expect(await new PrismaCatalogWatch(prisma).watch(NOW)).toEqual([
      { code: "draftProducts", count: 1 },
      { code: "scheduledProducts", count: 1 },
    ]);
  });

  it("reports nothing when everything is fine", async () => {
    expect(await new PrismaCatalogWatch(prisma).watch(NOW)).toEqual([]);
  });
});
