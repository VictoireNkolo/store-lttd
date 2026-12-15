import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { catalog, disconnect, settings } from "@/composition-root";
import { PrismaCommerceCatalog } from "./prisma-commerce-catalog";
import { systemClock } from "@/shared/kernel/clock";
import { prisma } from "@/shared/persistence/prisma-client";
import { cleanCommerce, givenCommerceCatalog } from "../../../../../tests/integration/commerce-fixtures";



const admin = { userId: "integration-admin" };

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
    it("[BO-05 §7] waits for an order being saved on a variant before deleting it, then counts that order", async () => {
      const commerce = await givenCommerceCatalog();
      const events: string[] = [];
      const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      const saving = prisma.$transaction(
        async (tx) => {
          await new PrismaCommerceCatalog(tx, systemClock).holdVariants([commerce.tshirtL.id]);
          await pause(800);
          await tx.order.create({
            data: {
              reference: "CMD-LOCK-0001",
              customerName: "Client",
              customerPhone: "237677000000",
              fulfillment: "pickup",
              subtotal: 12_000,
              discount: 0,
              total: 12_000,
              whatsAppMessage: "Commande CMD-LOCK-0001",
              lines: {
                create: [{ position: 1, variantId: commerce.tshirtL.id, productId: commerce.tshirtL.productId, productRef: "LTDD-TS-010", productName: "T-shirt Bandeau", brandName: "LTDD", color: "Noir", size: "L", quantity: 1, unitPrice: 12_000, basePrice: 12_000 }],
              },
            },
          });
          events.push("order saved");
        },
        { timeout: 10_000 },
      );
      await pause(150);

      const deletion = catalog.deleteProductVariant.execute({ actor: admin, productId: commerce.tshirtL.productId, variantId: commerce.tshirtL.id });
      await expect(deletion).rejects.toMatchObject({ code: "VARIANT_ORDERED", count: 1 });
      await saving;

      expect(events).toEqual(["order saved"]);
      expect(await prisma.variant.findUnique({ where: { id: commerce.tshirtL.id } })).not.toBeNull();
    });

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
