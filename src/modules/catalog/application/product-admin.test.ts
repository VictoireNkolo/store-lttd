import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryMediaRepository } from "@/modules/media/testing/in-memory-media";
import { RecordingCatalogReferences } from "@/modules/campaigns/testing/recording-catalog-references";
import { FixedOrderedVariants } from "@/modules/orders/testing/fixed-ordered-variants";
import { RecordingAdminNotifier } from "@/modules/notifications/testing/in-memory-notifications";
import { RecordingSlugRedirects } from "@/modules/seo/testing/recording-slug-redirects";
import { StockAlerts } from "./stock-alerts";
import { InMemoryCatalogLookup, InMemoryProductRepository, aProductDraft } from "../testing/in-memory-catalog";
import {
  CatalogItemNotFound,
  InvalidCategoryAssignment,
  MediaNotUsable,
  ProductNotPublishable,
  ReferenceAlreadyTaken,
  SeriesOfAnotherBrand,
  SlugAlreadyTaken,
  TooManyImages,
} from "./catalog-errors";
import {
  ChangeProductStatus,
  DeleteProductVariant,
  GenerateProductVariants,
  InvalidStock,
  MAX_IMAGES_PER_COLOR,
  SaveProduct,
  SetProductColorMedia,
  UpdateVariantDetails,
  UpdateVariantStock,
} from "./product-admin";

const actor = { userId: "user-1" };
const NO_ALERTS = { afterChange: async () => {} };

function aMedia(id: string, alt: string, mime = "image/jpeg") {
  const at = new Date("2026-12-12T10:00:00Z");
  return { id, revision: 1, originalName: `${id}.jpg`, folder: "products" as const, mime, sizeKb: 10, width: 100, height: 100, alt, focal: { x: 50, y: 50 }, crop: null, formats: [], createdAt: at, updatedAt: at };
}

describe("product administration", () => {
  let lookup: InMemoryCatalogLookup;
  let products: InMemoryProductRepository;
  let auditLog: InMemoryAuditLog;
  let slugRedirects: RecordingSlugRedirects;
  let media: InMemoryMediaRepository;
  let deps: { products: InMemoryProductRepository; lookup: InMemoryCatalogLookup; auditLog: InMemoryAuditLog; slugRedirects: RecordingSlugRedirects; media: InMemoryMediaRepository };

  beforeEach(() => {
    lookup = new InMemoryCatalogLookup();
    products = new InMemoryProductRepository(lookup);
    auditLog = new InMemoryAuditLog();
    slugRedirects = new RecordingSlugRedirects();
    media = new InMemoryMediaRepository();
    media.items.set("share", aMedia("share", "Veste noire"));
    media.items.set("share-no-alt", aMedia("share-no-alt", ""));
    media.items.set("share-svg", aMedia("share-svg", "Logo", "image/svg+xml"));
    deps = { products, lookup, auditLog, slugRedirects, media };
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

    it("redirects the old address when the slug changes, and only then [BO-05.2] [BO-07.7]", async () => {
      const productId = await created({ slug: "hoodie-noir" });
      await new SaveProduct(deps).execute({ actor, productId, draft: aProductDraft({ slug: "hoodie-noir", basePrice: 11000 }) });
      await new SaveProduct(deps).execute({ actor, productId, draft: aProductDraft({ slug: "hoodie-ltdd" }) });

      expect(slugRedirects.calls).toEqual([
        { previous: null, current: { kind: "product", slug: "hoodie-noir" } },
        { previous: { kind: "product", slug: "hoodie-noir" }, current: { kind: "product", slug: "hoodie-ltdd" } },
      ]);
    });

    it("stores the share image and refuses one that is missing or without alternative text [BO-07 §6]", async () => {
      const productId = await created({ seoImageId: "share" });
      expect(products.products.get(productId)?.seoImageId).toBe("share");

      await expect(new SaveProduct(deps).execute({ actor, productId: null, draft: aProductDraft({ ref: "R2", slug: "autre-slug", seoImageId: "missing" }) })).rejects.toMatchObject({ reason: "missing" });
      await expect(new SaveProduct(deps).execute({ actor, productId: null, draft: aProductDraft({ ref: "R3", slug: "slug-3", seoImageId: "share-no-alt" }) })).rejects.toMatchObject({ reason: "missingAlt" });
      await expect(new SaveProduct(deps).execute({ actor, productId: null, draft: aProductDraft({ ref: "R4", slug: "slug-4", seoImageId: "share-svg" }) })).rejects.toMatchObject({ reason: "wrongKind" });
    });

    it("[BO-05 §6] stores the long description as a sanitized rich text: unsafe links and unknown nodes go away", async () => {
      const description = {
        type: "doc",
        content: [
          { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Matière" }] },
          { type: "paragraph", content: [{ type: "text", text: "Coton", marks: [{ type: "bold" }, { type: "link", attrs: { href: "javascript:alert(1)" } }] }] },
          { type: "image", attrs: { src: "https://evil.example/x.png" } },
          { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Brodé" }] }] }] },
        ],
      };

      const productId = await created({ description: description as never });

      expect(products.products.get(productId)?.description).toEqual({
        type: "doc",
        content: [
          { type: "heading", level: 2, content: [{ type: "text", text: "Matière" }] },
          { type: "paragraph", content: [{ type: "text", text: "Coton", marks: [{ type: "bold" }] }] },
          { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Brodé" }] }] }] },
        ],
      });
    });

    it("[BO-05 §7] stores a low-stock threshold of its own, or none to follow the Commerce setting", async () => {
      const own = await created({ lowStockThreshold: 5 });
      const followsSetting = await created({ ref: "LTDD-TS-002", slug: "autre", lowStockThreshold: null });

      expect(products.products.get(own)?.lowStockThreshold).toBe(5);
      expect(products.products.get(followsSetting)?.lowStockThreshold).toBeNull();
      await expect(new SaveProduct(deps).execute({ actor, productId: own, draft: aProductDraft({ lowStockThreshold: -1 }) })).rejects.toMatchObject({ code: "INVALID_LOW_STOCK_THRESHOLD" });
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
      products.given(productId, { imageCount: 1, variants: [{ id: "v1", colorId: "color-black", size: "M", sku: "X", stock: 3, enabled: true, price: null }] });

      await new ChangeProductStatus(deps).execute({ actor, productId, status: "published" });
      await new ChangeProductStatus(deps).execute({ actor, productId, status: "hidden" });

      expect(products.products.get(productId)?.status).toBe("hidden");
      expect(auditLog.actions()).toContain("product.published");
    });
  });

  describe("[BO-05.5] GenerateProductVariants", () => {
    it("creates the missing combinations and keeps existing stock", async () => {
      const productId = await created();
      products.given(productId, { variants: [{ id: "v-black-m", colorId: "color-black", size: "M", sku: "LTDD-TS-001-NOIR-M", stock: 7, enabled: true, price: null }] });

      const { created: count } = await new GenerateProductVariants(deps).execute({ actor, productId, colorIds: ["color-black", "color-green"] });

      expect(count).toBe(5);
      const variants = await products.findVariants(productId);
      expect(variants).toHaveLength(6);
      expect(variants.find((variant) => variant.id === "v-black-m")?.stock).toBe(7);
    });
  });

  describe("[BO-07 §5] SetProductColorMedia", () => {
    let media: InMemoryMediaRepository;

    beforeEach(() => {
      media = new InMemoryMediaRepository();
      media.items.set("with-alt", aMedia("with-alt", "Veste noire"));
      media.items.set("also-alt", aMedia("also-alt", "Veste noire, dos"));
      media.items.set("no-alt", aMedia("no-alt", ""));
      media.items.set("brochure", aMedia("brochure", "Brochure", "application/pdf"));
    });

    async function withColors() {
      const productId = await created();
      await new GenerateProductVariants(deps).execute({ actor, productId, colorIds: ["color-black", "color-green"] });
      return productId;
    }

    const attach = (productId: string, mediaIds: string[], colorId = "color-black") =>
      new SetProductColorMedia({ ...deps, media }).execute({ actor, productId, colorId, mediaIds });

    it("stores the ordered images of a color and records before and after in the journal", async () => {
      const productId = await withColors();

      await attach(productId, ["also-alt", "with-alt"]);
      await attach(productId, ["with-alt"]);

      expect(await products.findColorMedia(productId)).toEqual([
        { colorId: "color-black", mediaIds: ["with-alt"] },
        { colorId: "color-green", mediaIds: [] },
      ]);
      expect(auditLog.entries.at(-1)).toMatchObject({ action: "product.media_updated", before: { mediaIds: ["also-alt", "with-alt"] }, after: { mediaIds: ["with-alt"] } });
    });

    it("lets an admin-created product pass the publication check once it has an image", async () => {
      const productId = await withColors();
      products.given(productId, { variants: [{ id: "v1", colorId: "color-black", size: "M", sku: "X", stock: 3, enabled: true, price: null }] });
      const publish = () => new ChangeProductStatus(deps).execute({ actor, productId, status: "published" });

      await expect(publish()).rejects.toMatchObject({ issues: [{ code: "missingImage" }] });
      await attach(productId, ["with-alt"]);
      await publish();

      expect(products.products.get(productId)?.status).toBe("published");
    });

    it("refuses a media without alternative text", async () => {
      const productId = await withColors();

      await expect(attach(productId, ["with-alt", "no-alt"])).rejects.toMatchObject({ reason: "missingAlt" });
      expect((await products.findColorMedia(productId))[0]?.mediaIds).toEqual([]);
    });

    it("refuses a file that is not a photo", async () => {
      const productId = await withColors();

      await expect(attach(productId, ["with-alt", "brochure"])).rejects.toMatchObject({ reason: "wrongKind" });
      expect((await products.findColorMedia(productId))[0]?.mediaIds).toEqual([]);
    });

    it("refuses a media that does not exist", async () => {
      const productId = await withColors();

      await expect(attach(productId, ["ghost"])).rejects.toBeInstanceOf(MediaNotUsable);
    });

    it("refuses a color the product does not have, and an unknown product", async () => {
      const productId = await withColors();

      await expect(attach(productId, ["with-alt"], "color-other")).rejects.toBeInstanceOf(CatalogItemNotFound);
      await expect(attach("ghost", ["with-alt"])).rejects.toBeInstanceOf(CatalogItemNotFound);
    });

    it("keeps each image once and caps the gallery of a color", async () => {
      const productId = await withColors();
      await attach(productId, ["with-alt", "with-alt"]);
      expect((await products.findColorMedia(productId))[0]?.mediaIds).toEqual(["with-alt"]);

      const tooMany = Array.from({ length: MAX_IMAGES_PER_COLOR + 1 }, (_, index) => `m${index}`);
      await expect(attach(productId, tooMany)).rejects.toBeInstanceOf(TooManyImages);
    });
  });

  describe("UpdateVariantDetails", () => {
    const variant = { id: "v1", colorId: "color-black", size: "M", sku: "LTDD-TS-001-NOIR-M", stock: 3, enabled: true, price: null };

    it("[BO-05 §7] changes the SKU and the specific price of a variant, with before and after in the journal", async () => {
      const productId = await created();
      products.given(productId, { variants: [{ ...variant }] });

      await new UpdateVariantDetails(deps).execute({ actor, productId, variantId: "v1", sku: " ltdd-ts-001-noir-m2 ", price: 12_000 });

      expect((await products.findVariants(productId))[0]).toMatchObject({ sku: "LTDD-TS-001-NOIR-M2", price: 12_000, stock: 3 });
      expect(auditLog.entries.at(-1)).toMatchObject({ action: "variant.updated", module: "products", before: { sku: variant.sku, price: null }, after: { sku: "LTDD-TS-001-NOIR-M2", price: 12_000 } });
    });

    it("clears the specific price so that the variant follows the reference price again", async () => {
      const productId = await created();
      products.given(productId, { variants: [{ ...variant, price: 12_000 }] });

      await new UpdateVariantDetails(deps).execute({ actor, productId, variantId: "v1", sku: variant.sku, price: null });

      expect((await products.findVariants(productId))[0]?.price).toBeNull();
    });

    it("refuses a SKU used by another variant, a malformed SKU, a price that is not a positive whole number and a variant of another product", async () => {
      const productId = await created();
      const other = await created({ ref: "LTDD-TS-002", slug: "autre" });
      products.given(productId, { variants: [{ ...variant }, { ...variant, id: "v2", size: "L", sku: "LTDD-TS-001-NOIR-L" }] });
      products.given(other, { variants: [{ ...variant, id: "v3", sku: "LTDD-TS-002-NOIR-M" }] });
      const update = new UpdateVariantDetails(deps);

      await expect(update.execute({ actor, productId, variantId: "v1", sku: "LTDD-TS-002-NOIR-M", price: null })).rejects.toMatchObject({ code: "SKU_ALREADY_TAKEN" });
      await expect(update.execute({ actor, productId, variantId: "v1", sku: "sku avec espaces", price: null })).rejects.toMatchObject({ code: "INVALID_SKU" });
      await expect(update.execute({ actor, productId, variantId: "v1", sku: variant.sku, price: 0 })).rejects.toMatchObject({ code: "INVALID_VARIANT_PRICE" });
      await expect(update.execute({ actor, productId, variantId: "v3", sku: "X-1", price: null })).rejects.toBeInstanceOf(CatalogItemNotFound);
    });
  });

  describe("DeleteProductVariant", () => {
    const variant = { id: "v1", colorId: "color-black", size: "M", sku: "LTDD-TS-001-NOIR-M", stock: 3, enabled: true, price: null };

    it("[BO-05 §7] deletes a combination that no order references, and journals it", async () => {
      const productId = await created();
      products.given(productId, { variants: [{ ...variant }, { ...variant, id: "v2", size: "L", sku: "LTDD-TS-001-NOIR-L" }] });

      await new DeleteProductVariant({ ...deps, orderedVariants: new FixedOrderedVariants(), campaigns: new RecordingCatalogReferences() }).execute({ actor, productId, variantId: "v1" });

      expect((await products.findVariants(productId)).map((candidate) => candidate.id)).toEqual(["v2"]);
      expect(products.lockedVariantIds).toEqual(["v1"]);
      expect(auditLog.entries.at(-1)).toMatchObject({ action: "variant.deleted", module: "products", entityId: "v1", before: { sku: variant.sku, stock: 3 } });
    });

    it("[BO-05 §7] removes the deleted combination from the campaigns' targets and fixed prices, and says how many were cleaned", async () => {
      const productId = await created();
      products.given(productId, { variants: [{ ...variant }] });
      const campaigns = new RecordingCatalogReferences(2);

      const result = await new DeleteProductVariant({ ...deps, orderedVariants: new FixedOrderedVariants(), campaigns }).execute({ actor, productId, variantId: "v1" });

      expect(campaigns.calls).toEqual([{ itemIds: ["v1"], actorId: actor.userId }]);
      expect(result).toEqual({ cleanedCampaigns: 2, deactivatedCampaigns: 0 });
    });

    it("refuses to delete a combination that orders reference, and says how many: the orders keep their frozen prices", async () => {
      const productId = await created();
      products.given(productId, { variants: [{ ...variant }] });

      await expect(new DeleteProductVariant({ ...deps, orderedVariants: new FixedOrderedVariants({ v1: 2 }), campaigns: new RecordingCatalogReferences() }).execute({ actor, productId, variantId: "v1" })).rejects.toMatchObject({
        code: "VARIANT_ORDERED",
        count: 2,
      });
      expect(await products.findVariants(productId)).toHaveLength(1);
    });
  });

  describe("UpdateVariantStock", () => {
    it("[BO-05.6] updates stock and status with before and after in the journal", async () => {
      const productId = await created();
      products.given(productId, { variants: [{ id: "v1", colorId: "color-black", size: "M", sku: "SKU-1", stock: 3, enabled: true, price: null }] });

      await new UpdateVariantStock({ ...deps, stockAlerts: NO_ALERTS }).execute({ actor, productId, variantId: "v1", stock: 0, enabled: false });

      expect((await products.findVariants(productId))[0]).toMatchObject({ stock: 0, enabled: false });
      // The stock before the change is read under a row lock: two changes at once cannot both see the old value.
      expect(products.lockedVariantIds).toEqual(["v1"]);
      expect(auditLog.entries.at(-1)).toMatchObject({ action: "variant.stock_updated", before: { stock: 3 }, after: { stock: 0, enabled: false } });
    });

    it("[BO-09.9] a manual change that brings the stock under the threshold, then to zero, notifies the team in the same use case", async () => {
      const notifier = new RecordingAdminNotifier();
      const productId = await created();
      products.given(productId, { variants: [{ id: "v1", colorId: "color-black", size: "M", sku: "SKU-1", stock: 6, enabled: true, price: null }] });
      const update = new UpdateVariantStock({ ...deps, stockAlerts: new StockAlerts({ levels: products.stockLevels, notifier, defaultThreshold: async () => 2 }) });

      await update.execute({ actor, productId, variantId: "v1", stock: 4, enabled: true });
      await update.execute({ actor, productId, variantId: "v1", stock: 2, enabled: true });
      await update.execute({ actor, productId, variantId: "v1", stock: 0, enabled: true });

      expect(notifier.requests.map((request) => [request.kind, request.data.stock])).toEqual([
        ["stock.lowStock", 2],
        ["stock.soldOut", 0],
      ]);
    });

    it("refuses a negative or decimal stock", async () => {
      const productId = await created();
      products.given(productId, { variants: [{ id: "v1", colorId: "color-black", size: "M", sku: "SKU-1", stock: 3, enabled: true, price: null }] });
      const update = new UpdateVariantStock({ ...deps, stockAlerts: NO_ALERTS });

      await expect(update.execute({ actor, productId, variantId: "v1", stock: -1, enabled: true })).rejects.toBeInstanceOf(InvalidStock);
      await expect(update.execute({ actor, productId, variantId: "v1", stock: 1.5, enabled: true })).rejects.toBeInstanceOf(InvalidStock);
    });
  });
});
