import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryCatalogLookup, InMemoryProductRepository, aProductDraft } from "../testing/in-memory-catalog";
import {
  InvalidCategoryAssignment,
  ProductNotPublishable,
  ReferenceAlreadyTaken,
  SeriesOfAnotherBrand,
  SlugAlreadyTaken,
} from "./catalog-errors";
import { ChangeProductStatus, GenerateProductVariants, InvalidStock, SaveProduct, UpdateVariantStock } from "./product-admin";

const actor = { userId: "user-1" };

describe("product administration", () => {
  let lookup: InMemoryCatalogLookup;
  let products: InMemoryProductRepository;
  let auditLog: InMemoryAuditLog;
  let deps: { products: InMemoryProductRepository; lookup: InMemoryCatalogLookup; auditLog: InMemoryAuditLog };

  beforeEach(() => {
    lookup = new InMemoryCatalogLookup();
    products = new InMemoryProductRepository(lookup);
    auditLog = new InMemoryAuditLog();
    deps = { products, lookup, auditLog };
  });

  async function created(changes = {}) {
    return (await new SaveProduct(deps).execute({ actor, productId: null, draft: aProductDraft(changes) })).productId;
  }

  describe("SaveProduct", () => {
    it("creates a draft and records it in the journal", async () => {
      const productId = await created();

      expect(products.products.get(productId)?.status).toBe("draft");
      expect(auditLog.actions()).toEqual(["product.created"]);
    });

    it("refuses a reference or a slug already used by another product", async () => {
      await created();
      const save = new SaveProduct(deps);

      await expect(save.execute({ actor, productId: null, draft: aProductDraft({ slug: "autre" }) })).rejects.toBeInstanceOf(ReferenceAlreadyTaken);
      await expect(save.execute({ actor, productId: null, draft: aProductDraft({ ref: "LTDD-TS-002" }) })).rejects.toBeInstanceOf(SlugAlreadyTaken);
    });

    it("keeps its own reference and slug on update, with before and after in the journal", async () => {
      const productId = await created();

      await new SaveProduct(deps).execute({ actor, productId, draft: aProductDraft({ basePrice: 12000 }) });

      const entry = auditLog.entries.at(-1);
      expect(entry).toMatchObject({ action: "product.updated", before: { basePrice: 10000 }, after: { basePrice: 12000 } });
    });

    it("refuses a series of another brand", async () => {
      await expect(
        new SaveProduct(deps).execute({ actor, productId: null, draft: aProductDraft({ brandId: "brand-other" }) }),
      ).rejects.toBeInstanceOf(SeriesOfAnotherBrand);
    });

    it("refuses two categories of a single-assignment type", async () => {
      await expect(
        new SaveProduct(deps).execute({ actor, productId: null, draft: aProductDraft({ categoryIds: ["cat-tshirts", "cat-jackets"] }) }),
      ).rejects.toBeInstanceOf(InvalidCategoryAssignment);
    });
  });

  describe("[BO-05.4] ChangeProductStatus", () => {
    it("refuses to publish an incomplete product and lists what is missing", async () => {
      const productId = await created({ categoryIds: ["cat-men"] });

      const publish = new ChangeProductStatus(deps).execute({ actor, productId, status: "published" });

      await expect(publish).rejects.toBeInstanceOf(ProductNotPublishable);
      await expect(publish).rejects.toMatchObject({
        issues: [{ code: "missingImage" }, { code: "missingCategory", typeId: "t-article" }, { code: "noAvailableVariant" }],
      });
      expect(products.products.get(productId)?.status).toBe("draft");
    });

    it("publishes a complete product and hides it again", async () => {
      const productId = await created();
      products.given(productId, { imageCount: 1, variants: [{ id: "v1", colorId: "color-black", size: "M", sku: "X", stock: 3, enabled: true }] });

      await new ChangeProductStatus(deps).execute({ actor, productId, status: "published" });
      await new ChangeProductStatus(deps).execute({ actor, productId, status: "hidden" });

      expect(products.products.get(productId)?.status).toBe("hidden");
      expect(auditLog.actions()).toContain("product.published");
    });
  });

  describe("[BO-05.5] GenerateProductVariants", () => {
    it("creates the missing combinations and keeps existing stock", async () => {
      const productId = await created();
      products.given(productId, { variants: [{ id: "v-black-m", colorId: "color-black", size: "M", sku: "LTDD-TS-001-NOIR-M", stock: 7, enabled: true }] });

      const { created: count } = await new GenerateProductVariants(deps).execute({ actor, productId, colorIds: ["color-black", "color-green"] });

      expect(count).toBe(5);
      const variants = await products.findVariants(productId);
      expect(variants).toHaveLength(6);
      expect(variants.find((variant) => variant.id === "v-black-m")?.stock).toBe(7);
    });
  });

  describe("UpdateVariantStock", () => {
    it("[BO-05.6] updates stock and status with before and after in the journal", async () => {
      const productId = await created();
      products.given(productId, { variants: [{ id: "v1", colorId: "color-black", size: "M", sku: "SKU-1", stock: 3, enabled: true }] });

      await new UpdateVariantStock(deps).execute({ actor, productId, variantId: "v1", stock: 0, enabled: false });

      expect((await products.findVariants(productId))[0]).toMatchObject({ stock: 0, enabled: false });
      expect(auditLog.entries.at(-1)).toMatchObject({ action: "variant.stock_updated", before: { stock: 3 }, after: { stock: 0, enabled: false } });
    });

    it("refuses a negative or decimal stock", async () => {
      const productId = await created();
      products.given(productId, { variants: [{ id: "v1", colorId: "color-black", size: "M", sku: "SKU-1", stock: 3, enabled: true }] });
      const update = new UpdateVariantStock(deps);

      await expect(update.execute({ actor, productId, variantId: "v1", stock: -1, enabled: true })).rejects.toBeInstanceOf(InvalidStock);
      await expect(update.execute({ actor, productId, variantId: "v1", stock: 1.5, enabled: true })).rejects.toBeInstanceOf(InvalidStock);
    });
  });
});
