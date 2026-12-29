import { afterAll, describe, expect, it } from "vitest";
import { prisma, type TransactionClient } from "@/shared/persistence/prisma-client";
import { PrismaCatalogWatch } from "./prisma-catalog-watch";

const NOW = new Date("2026-12-15T10:00:00Z");

class RolledBack extends Error {}

// The watch counts the whole catalog: each case runs in a transaction rolled back at the end, where the products
// already in the database are set aside (deleted), so the data of the other suites is never touched.
async function inRolledBackCatalog(work: (client: TransactionClient) => Promise<void>): Promise<void> {
  await prisma
    .$transaction(async (client) => {
      await client.product.updateMany({ where: { deletedAt: null }, data: { deletedAt: NOW } });
      await work(client);
      throw new RolledBack();
    })
    .catch((error: unknown) => {
      if (!(error instanceof RolledBack)) throw error;
    });
}

describe("PrismaCatalogWatch against PostgreSQL [BO-04 §3]", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("counts the drafts and the publications scheduled in the future, and nothing deleted", async () => {
    await inRolledBackCatalog(async (client) => {
      const chart = await client.sizeChart.create({ data: { slug: "watch-int-adult", name: "Adultes", sizes: ["S"] } });
      const brand = await client.brand.create({ data: { name: "Watch", slug: "watch-int" } });
      const base = { brandId: brand.id, sizeChartId: chart.id, basePrice: 1000 };
      await client.product.create({ data: { ...base, ref: "WATCH-A", slug: "watch-a", name: "A", status: "draft" } });
      await client.product.create({ data: { ...base, ref: "WATCH-B", slug: "watch-b", name: "B", status: "draft", deletedAt: NOW } });
      await client.product.create({ data: { ...base, ref: "WATCH-C", slug: "watch-c", name: "C", status: "published", publishAt: new Date("2026-12-20T00:00:00Z") } });
      await client.product.create({ data: { ...base, ref: "WATCH-D", slug: "watch-d", name: "D", status: "published", publishAt: new Date("2026-12-01T00:00:00Z") } });

      expect(await new PrismaCatalogWatch(client).watch(NOW)).toEqual([
        { code: "draftProducts", count: 1 },
        { code: "scheduledProducts", count: 1 },
      ]);
    });
  });

  it("reports nothing when everything is fine", async () => {
    await inRolledBackCatalog(async (client) => {
      expect(await new PrismaCatalogWatch(client).watch(NOW)).toEqual([]);
    });
  });
});
