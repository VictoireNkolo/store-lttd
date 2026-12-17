import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryMediaRepository } from "@/modules/media/testing/in-memory-media";
import { RecordingSlugRedirects } from "@/modules/seo/testing/recording-slug-redirects";
import { InMemoryCatalogLookup, InMemoryProductRepository, aProductDraft } from "../testing/in-memory-catalog";
import { CatalogItemNotFound } from "./catalog-errors";
import { GenerateProductVariants, SaveProduct } from "./product-admin";
import { DuplicateProduct } from "./product-duplicate";

const actor = { userId: "user-1" };

describe("DuplicateProduct [BO-03.6]", () => {
  let products: InMemoryProductRepository;
  let auditLog: InMemoryAuditLog;
  let duplicate: DuplicateProduct;
  let sourceId: string;
  let media: InMemoryMediaRepository;

  beforeEach(async () => {
    const lookup = new InMemoryCatalogLookup();
    products = new InMemoryProductRepository(lookup);
    auditLog = new InMemoryAuditLog();
    media = new InMemoryMediaRepository();
    const deps = { products, lookup, auditLog };
    const saveProduct = new SaveProduct({ ...deps, slugRedirects: new RecordingSlugRedirects(), media });
    duplicate = new DuplicateProduct({ products, saveProduct, generateVariants: new GenerateProductVariants(deps), auditLog, media });

    sourceId = (await saveProduct.execute({ actor, productId: null, draft: aProductDraft({ publishAt: new Date("2027-01-01T00:00:00Z") }) })).productId;
    products.given(sourceId, { status: "published" });
    await new GenerateProductVariants(deps).execute({ actor, productId: sourceId, colorIds: ["color-black"] });
    await products.setColorMedia(sourceId, "color-black", ["media-1", "media-2"]);
    auditLog.entries.length = 0;
  });

  it("creates a draft named with the copy word, with its own reference and address", async () => {
    const { productId } = await duplicate.execute({ actor, productId: sourceId, copyWord: "copie" });

    const copy = products.products.get(productId);
    expect(copy).toMatchObject({ name: "T-shirt Main du Temps (copie)", ref: "LTDD-TS-001-COPIE", slug: "t-shirt-main-du-temps-copie", status: "draft", publishAt: null });
    expect(copy?.categoryIds).toEqual(["cat-men", "cat-tshirts"]);
  });

  it("copies the colors, the images and the variants without their stock", async () => {
    const at = new Date("2026-12-12T10:00:00Z");
    for (const id of ["media-1", "media-2"]) media.items.set(id, { id, revision: 1, originalName: `${id}.jpg`, folder: "products" as const, mime: "image/jpeg", sizeKb: 1, width: 1, height: 1, alt: "Photo", focal: { x: 50, y: 50 }, crop: null, formats: [], createdAt: at, updatedAt: at });
    const { productId } = await duplicate.execute({ actor, productId: sourceId, copyWord: "copie" });

    const copy = products.products.get(productId);
    expect(copy?.colorIds).toEqual(["color-black"]);
    expect(copy?.colorMedia["color-black"]).toEqual(["media-1", "media-2"]);
    expect(copy?.variants.map((variant) => variant.stock)).toEqual([0, 0, 0]);
  });

  it("leaves out the images that are no longer usable instead of failing", async () => {
    const at = new Date("2026-12-12T10:00:00Z");
    const photo = (id: string, alt: string, mime = "image/jpeg") => ({ id, revision: 1, originalName: `${id}.jpg`, folder: "products" as const, mime, sizeKb: 1, width: 1, height: 1, alt, focal: { x: 50, y: 50 }, crop: null, formats: [], createdAt: at, updatedAt: at });
    media.items.set("media-1", photo("media-1", "Photo"));
    media.items.set("media-2", photo("media-2", ""));

    const { productId } = await duplicate.execute({ actor, productId: sourceId, copyWord: "copie" });

    expect(products.products.get(productId)?.colorMedia["color-black"]).toEqual(["media-1"]);
  });

  it("copies the rich description, the stock threshold and the price of each variant, with new unique SKUs", async () => {
    const description = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Coupe ample" }] }] };
    products.given(sourceId, { description, lowStockThreshold: 4 } as never);
    const sourceVariant = products.products.get(sourceId)?.variants[0];
    if (sourceVariant) sourceVariant.price = 12000;

    const { productId } = await duplicate.execute({ actor, productId: sourceId, copyWord: "copie" });

    const copy = products.products.get(productId);
    expect(copy?.description).toEqual(description);
    expect(copy?.lowStockThreshold).toBe(4);
    expect(copy?.variants.find((variant) => variant.size === sourceVariant?.size)?.price).toBe(12000);
    const skus = [...products.products.values()].flatMap((product) => product.variants.map((variant) => variant.sku));
    expect(new Set(skus).size).toBe(skus.length);
  });

  it("finds a free reference and address when the product is copied twice", async () => {
    await duplicate.execute({ actor, productId: sourceId, copyWord: "copie" });
    const { productId } = await duplicate.execute({ actor, productId: sourceId, copyWord: "copie" });

    expect(products.products.get(productId)).toMatchObject({ ref: "LTDD-TS-001-COPIE-2", slug: "t-shirt-main-du-temps-copie-2" });
  });

  it("journals the duplication with the source", async () => {
    const { productId } = await duplicate.execute({ actor, productId: sourceId, copyWord: "copie" });

    expect(auditLog.actions()).toContain("product.duplicated");
    expect(auditLog.entries.find((entry) => entry.action === "product.duplicated")).toMatchObject({ entityId: productId, before: { sourceId } });
  });

  it("refuses an unknown product", async () => {
    await expect(duplicate.execute({ actor, productId: "ghost", copyWord: "copie" })).rejects.toBeInstanceOf(CatalogItemNotFound);
  });
});
