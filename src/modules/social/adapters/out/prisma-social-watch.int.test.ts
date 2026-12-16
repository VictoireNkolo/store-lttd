import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { social } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaSocialWatch } from "./prisma-social-watch";

const NOW = new Date("2026-12-15T10:00:00Z");
const REF = "INT-WATCH-001";

async function post(title: string, statusByNetwork: object, scheduledAt: Date | null = null, product?: { id: string }) {
  await prisma.socialPost.create({
    data: { title, networks: ["facebook"], texts: {}, statusByNetwork, authorId: "user-1", scheduledAt, ...(product ? { contentType: "product", contentId: product.id } : {}) },
  });
}

const watch = () => new PrismaSocialWatch(prisma, social.products);

describe("PrismaSocialWatch against PostgreSQL [BO-04 §3]", () => {
  beforeEach(() => prisma.socialPost.deleteMany());
  afterAll(async () => {
    await prisma.socialPost.deleteMany();
    await prisma.product.deleteMany({ where: { ref: REF } });
    await prisma.color.deleteMany({ where: { code: "int-watch-color" } });
    await prisma.brand.deleteMany({ where: { slug: "int-watch-brand" } });
    await prisma.sizeChart.deleteMany({ where: { slug: "int-watch-chart" } });
    await prisma.$disconnect();
  });

  it("counts the scheduled posts and the posts that failed on a network", async () => {
    await post("Programmée", { facebook: { status: "scheduled" } }, new Date("2026-12-20T10:00:00Z"));
    await post("Échec", { facebook: { status: "failed" }, instagram: { status: "published" } });
    await post("Publiée", { facebook: { status: "published" } });
    await post("Brouillon", { facebook: { status: "draft" } });

    expect(await watch().watch(NOW)).toEqual([
      { code: "scheduledPosts", count: 1 },
      { code: "failedPosts", count: 1 },
    ]);
  });

  it("does not count a scheduled post whose date is past", async () => {
    await post("Passée", { facebook: { status: "scheduled" } }, new Date("2026-12-01T10:00:00Z"));

    expect(await watch().watch(NOW)).toEqual([]);
  });

  it("[BO-08.3] counts the posts still to publish whose product has no stock left, and stops when stock comes back", async () => {
    const brand = await prisma.brand.upsert({ where: { slug: "int-watch-brand" }, update: {}, create: { name: "Int watch brand", slug: "int-watch-brand" } });
    const chart = await prisma.sizeChart.upsert({ where: { slug: "int-watch-chart" }, update: {}, create: { slug: "int-watch-chart", name: "Int watch chart", sizes: ["M"] } });
    const color = await prisma.color.upsert({ where: { code: "int-watch-color" }, update: {}, create: { code: "int-watch-color", name: "Test", hex: "#111111" } });
    const product = await prisma.product.upsert({
      where: { ref: REF },
      update: { status: "published", availability: "available" },
      create: { ref: REF, slug: "int-watch-product", name: "Produit épuisé", brandId: brand.id, sizeChartId: chart.id, basePrice: 1000, status: "published" },
    });
    await prisma.variant.deleteMany({ where: { productId: product.id } });
    const variant = await prisma.variant.create({ data: { productId: product.id, colorId: color.id, size: "M", sku: `${REF}-M`, stock: 0 } });
    await post("Pour le produit épuisé", { facebook: { status: "draft" } }, null, product);
    await post("Déjà publiée", { facebook: { status: "published" } }, null, product);

    expect(await watch().watch(NOW)).toEqual([{ code: "soldOutPosts", count: 1 }]);

    await prisma.variant.update({ where: { id: variant.id }, data: { stock: 3 } });
    expect(await watch().watch(NOW)).toEqual([]);
  });
});
