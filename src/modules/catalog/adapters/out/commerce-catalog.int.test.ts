import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnect, settings } from "@/composition-root";
import { PrismaCommerceCatalog } from "./prisma-commerce-catalog";
import { systemClock } from "@/shared/kernel/clock";
import { prisma } from "@/shared/persistence/prisma-client";
import { cleanCommerce, givenCommerceCatalog } from "../../../../../tests/integration/commerce-fixtures";



async function clean() {
  await cleanCommerce();
  settings.reader.invalidate();
}


describe("catalog ports of the commerce modules against PostgreSQL", () => {
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await disconnect();
  });

  describe("catalog ports for campaigns and orders", () => {
    it("reads the pricing facts with the parent categories, and the published products of a selection", async () => {
      const catalog = await givenCommerceCatalog();
      const facts = new PrismaCommerceCatalog(prisma, systemClock);

      const [tshirtL] = await facts.factsFor([{ productId: catalog.tshirt.id, variantId: catalog.tshirtL.id }]);
      expect(tshirtL).toMatchObject({ basePrice: 10_000, variantPrice: 12_000, seriesId: catalog.bandeau.id });
      expect(new Set(tshirtL?.categoryIds)).toEqual(new Set([catalog.boys.id, catalog.men.id]));
      expect(await facts.factsFor([{ productId: catalog.hoodie.id, variantId: catalog.tshirtL.id }])).toEqual([]);

      expect(await facts.publishedProductIdsIn({ scope: "categories", targetIds: [catalog.men.id], excludedProductIds: [] })).toEqual([catalog.tshirt.id]);
      expect(new Set(await facts.publishedProductIdsIn({ scope: "all", targetIds: [], excludedProductIds: [catalog.hoodie.id] }))).toEqual(new Set([catalog.tshirt.id]));
      expect(await facts.publishedProductIdsIn({ scope: "variants", targetIds: [catalog.hoodieM.id], excludedProductIds: [] })).toEqual([catalog.hoodie.id]);
      expect((await facts.productCards([catalog.tshirt.id, catalog.draft.id]))[0]).toMatchObject({ slug: "t-shirt-bandeau", mainMediaId: "media-tshirt" });
    });

    it("says that a variant of a draft product is not purchasable", async () => {
      const catalog = await givenCommerceCatalog();
      const variants = await new PrismaCommerceCatalog(prisma, systemClock).variants([catalog.draftM.id, catalog.tshirtM.id]);

      expect(variants.find((variant) => variant.variantId === catalog.draftM.id)?.purchasable).toBe(false);
      expect(variants.find((variant) => variant.variantId === catalog.tshirtM.id)).toMatchObject({ purchasable: true, brandName: "LTDD", colorName: "Noir" });
    });

    it("[BO-09.2] never sells the last piece twice: two concurrent reservations, one shortage", async () => {
      const catalog = await givenCommerceCatalog();
      const reserveLast = () =>
        prisma.$transaction(async (client) => {
          const shortages = await new PrismaCommerceCatalog(client, systemClock).reserve([{ variantId: catalog.tshirtL.id, quantity: 1 }]);
          if (shortages.length > 0) throw new Error("shortage");
        });

      const results = await Promise.allSettled([reserveLast(), reserveLast()]);

      expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
      expect((await prisma.variant.findUniqueOrThrow({ where: { id: catalog.tshirtL.id } })).stock).toBe(0);
      await expect(prisma.variant.update({ where: { id: catalog.tshirtL.id }, data: { stock: -1 } })).rejects.toThrow();
    });
  });

});
