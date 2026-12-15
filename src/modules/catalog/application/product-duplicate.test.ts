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

  beforeEach(async () => {
    const lookup = new InMemoryCatalogLookup();
    products = new InMemoryProductRepository(lookup);
    auditLog = new InMemoryAuditLog();
    const deps = { products, lookup, auditLog };
    const saveProduct = new SaveProduct({ ...deps, slugRedirects: new RecordingSlugRedirects(), media: new InMemoryMediaRepository() });
    duplicate = new DuplicateProduct({ products, saveProduct, generateVariants: new GenerateProductVariants(deps), auditLog });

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
    const { productId } = await duplicate.execute({ actor, productId: sourceId, copyWord: "copie" });

    const copy = products.products.get(productId);
    expect(copy?.colorIds).toEqual(["color-black"]);
    expect(copy?.colorMedia["color-black"]).toEqual(["media-1", "media-2"]);
    expect(copy?.variants.map((variant) => variant.stock)).toEqual([0, 0, 0]);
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
