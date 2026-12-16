import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryCatalogLookup, InMemoryProductRepository, aProductDraft } from "../testing/in-memory-catalog";
import { InMemoryCatalogTrash } from "../testing/in-memory-catalog-trash";
import { CatalogItemNotFound } from "./catalog-errors";
import { RestoreBlocked } from "@/shared/kernel/trash-bin";
import { CatalogTrashAdmin } from "./catalog-trash";
import { BulkProductActions, MAX_BULK_ITEMS } from "./product-bulk";
import { ChangeProductStatus } from "./product-admin";

const actor = { userId: "user-1" };

describe("bulk product actions [BO-03.2]", () => {
  let lookup: InMemoryCatalogLookup;
  let products: InMemoryProductRepository;
  let trash: InMemoryCatalogTrash;
  let auditLog: InMemoryAuditLog;
  let bulk: BulkProductActions;

  beforeEach(() => {
    lookup = new InMemoryCatalogLookup();
    products = new InMemoryProductRepository(lookup);
    trash = new InMemoryCatalogTrash(products, lookup);
    auditLog = new InMemoryAuditLog();
    bulk = new BulkProductActions({ products, changeStatus: new ChangeProductStatus({ products, lookup, auditLog }), trash, auditLog });
  });

  async function product(ref: string, state: { status?: "draft" | "published" | "hidden" | "archived"; publishable?: boolean } = {}): Promise<string> {
    const id = await products.create(aProductDraft({ ref, slug: ref.toLowerCase(), name: `Produit ${ref}` }));
    products.given(id, {
      status: state.status ?? "draft",
      imageCount: state.publishable === false ? 0 : 2,
      variants: [{ id: `v-${ref}`, colorId: "color-black", size: "M", sku: `${ref}-M`, stock: 5, enabled: true, price: null }],
    });
    return id;
  }

  it("hides several products and journals each one", async () => {
    const first = await product("A", { status: "published" });
    const second = await product("B", { status: "published" });

    const result = await bulk.execute({ actor, action: "hide", productIds: [first, second] });

    expect(result).toEqual({ done: [first, second], failed: [] });
    expect([first, second].map((id) => products.products.get(id)?.status)).toEqual(["hidden", "hidden"]);
    expect(auditLog.actions()).toEqual(["product.hidden", "product.hidden"]);
  });

  it("publishes the products that can be and reports the others with the reason", async () => {
    const ready = await product("A");
    const withoutImage = await product("B", { publishable: false });

    const result = await bulk.execute({ actor, action: "publish", productIds: [ready, withoutImage] });

    expect(result.done).toEqual([ready]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]).toMatchObject({ id: withoutImage, name: "Produit B", code: "PRODUCT_NOT_PUBLISHABLE" });
    expect(result.failed[0]?.issues?.length).toBeGreaterThan(0);
    expect(products.products.get(withoutImage)?.status).toBe("draft");
  });

  it("leaves a product that already has the requested status untouched", async () => {
    const id = await product("A", { status: "archived" });

    const result = await bulk.execute({ actor, action: "archive", productIds: [id] });

    expect(result.done).toEqual([id]);
    expect(auditLog.actions()).toEqual([]);
  });

  it("moves the products to the trash and journals the deletion", async () => {
    const id = await product("A", { status: "published" });

    const result = await bulk.execute({ actor, action: "delete", productIds: [id] });

    expect(result.done).toEqual([id]);
    expect(trash.has("product", id)).toBe(true);
    expect(auditLog.actions()).toEqual(["product.deleted"]);
  });

  it("reports an unknown product instead of stopping the others", async () => {
    const id = await product("A", { status: "published" });

    const result = await bulk.execute({ actor, action: "hide", productIds: ["ghost", id] });

    expect(result.done).toEqual([id]);
    expect(result.failed).toEqual([{ id: "ghost", name: "ghost", code: "NOT_FOUND" }]);
  });

  it("handles an identifier once and no more than the limit", async () => {
    const id = await product("A", { status: "published" });
    const ghosts = Array.from({ length: MAX_BULK_ITEMS + 20 }, (_, index) => `ghost-${index}`);

    const result = await bulk.execute({ actor, action: "hide", productIds: [id, id, ...ghosts] });

    expect(result.done).toEqual([id]);
    expect(result.failed).toHaveLength(MAX_BULK_ITEMS - 1);
  });
});

describe("catalog trash [BO-03.4]", () => {
  let products: InMemoryProductRepository;
  let trash: InMemoryCatalogTrash;
  let auditLog: InMemoryAuditLog;
  let admin: CatalogTrashAdmin;

  beforeEach(() => {
    const lookup = new InMemoryCatalogLookup();
    products = new InMemoryProductRepository(lookup);
    trash = new InMemoryCatalogTrash(products, lookup);
    auditLog = new InMemoryAuditLog();
    admin = new CatalogTrashAdmin({ trash, auditLog });
  });

  it("brings a trashed product back and journals the restoration", async () => {
    const id = await products.create(aProductDraft());
    await trash.trashProduct(id);

    await admin.restore(actor, "product", id);

    expect(trash.has("product", id)).toBe(false);
    expect(auditLog.actions()).toEqual(["product.restored"]);
  });

  it("returns the name of the restored item", async () => {
    const id = await products.create(aProductDraft());
    await trash.trashProduct(id);

    expect(await admin.restore(actor, "product", id)).toEqual({ name: "T-shirt Main du Temps", hidden: false });
  });

  it("restores a published product hidden when it can no longer be published, and journals it", async () => {
    const id = await products.create(aProductDraft());
    products.given(id, { status: "published", imageCount: 0, variants: [{ id: "v", colorId: "c", size: "M", sku: "S", stock: 3, enabled: true, price: null }] });
    await trash.trashProduct(id);

    const result = await admin.restore(actor, "product", id);

    expect(result.hidden).toBe(true);
    expect(products.products.get(id)?.status).toBe("hidden");
    expect(auditLog.entries[0]?.after).toMatchObject({ status: "hidden" });
  });

  it("restores a published product as it was when it is still complete", async () => {
    const id = await products.create(aProductDraft());
    products.given(id, { status: "published", imageCount: 2, variants: [{ id: "v", colorId: "c", size: "M", sku: "S", stock: 3, enabled: true, price: null }] });
    await trash.trashProduct(id);

    expect((await admin.restore(actor, "product", id)).hidden).toBe(false);
    expect(products.products.get(id)?.status).toBe("published");
  });

  it("refuses to restore an item whose parent is still in the trash, and says which one", async () => {
    trash.givenTrashed("category", "child", "Hoodies", [{ code: "parentInTrash", name: "Vêtements" }]);

    const attempt = admin.restore(actor, "category", "child");

    await expect(attempt).rejects.toBeInstanceOf(RestoreBlocked);
    await expect(attempt).rejects.toMatchObject({ blocks: [{ code: "parentInTrash", name: "Vêtements" }] });
    expect(trash.has("category", "child")).toBe(true);
    expect(auditLog.actions()).toEqual([]);
  });

  it("refuses an item that is not in the trash", async () => {
    await expect(admin.restore(actor, "series", "alive")).rejects.toBeInstanceOf(CatalogItemNotFound);
  });
});
