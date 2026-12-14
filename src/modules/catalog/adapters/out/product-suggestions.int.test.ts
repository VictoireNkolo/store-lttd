import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { catalog, disconnect } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";
import { InvalidSuggestions } from "../../application/catalog-errors";
import { PrismaProductRepository } from "./prisma-product-repository";
import { PrismaStorefrontQueries } from "./prisma-storefront-queries";

async function clean() {
  await prisma.auditLogEntry.deleteMany();
  await prisma.productSuggestion.deleteMany();
  await prisma.variant.deleteMany();
  await prisma.productColor.deleteMany();
  await prisma.product.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.sizeChart.deleteMany();
}

async function givenProducts() {
  const brand = await prisma.brand.create({ data: { name: "Le Temps De Dieu", slug: "ltdd", isPrimary: true } });
  const chart = await prisma.sizeChart.create({ data: { slug: "adult", name: "Adultes", sizes: ["M"] } });
  const make = (ref: string, extra: { status?: "published" | "draft"; deletedAt?: Date } = {}) =>
    prisma.product.create({ data: { ref, slug: ref.toLowerCase(), name: ref, brandId: brand.id, basePrice: 10_000, sizeChartId: chart.id, status: "published", ...extra } });
  return {
    tee: await make("LTDD-TS-001"),
    hoodie: await make("LTDD-HD-001"),
    cap: await make("LTDD-CA-001"),
    draft: await make("LTDD-TS-002", { status: "draft" }),
    deleted: await make("LTDD-TS-003", { deletedAt: new Date("2026-12-01T00:00:00Z") }),
  };
}

const actor = { userId: "user-1" };

describe("product suggestions against PostgreSQL", () => {
  const products = new PrismaProductRepository(prisma);
  let given: Awaited<ReturnType<typeof givenProducts>>;

  beforeEach(async () => {
    await clean();
    given = await givenProducts();
  });
  afterAll(async () => {
    await clean();
    await disconnect();
  });

  it("replaces the list and reads it back in its order", async () => {
    await products.setSuggestions(given.tee.id, [given.cap.id, given.hoodie.id]);
    await products.setSuggestions(given.tee.id, [given.hoodie.id, given.cap.id]);

    expect(await products.findSuggestionIds(given.tee.id)).toEqual([given.hoodie.id, given.cap.id]);
  });

  it("reports the publication of existing products and leaves out deleted or unknown ones", async () => {
    const result = await products.publicationOf([given.hoodie.id, given.draft.id, given.deleted.id, "missing"]);

    expect(result.sort((a, b) => a.id.localeCompare(b.id))).toEqual(
      [
        { id: given.hoodie.id, published: true },
        { id: given.draft.id, published: false },
      ].sort((a, b) => a.id.localeCompare(b.id)),
    );
  });

  it("refuses a self-suggestion in the database too", async () => {
    await expect(prisma.productSuggestion.create({ data: { productId: given.tee.id, suggestedProductId: given.tee.id, position: 0 } })).rejects.toThrow();
  });

  it("saves through the use case in one transaction, with its journal entry", async () => {
    await catalog.setProductSuggestions.execute({ actor, productId: given.tee.id, suggestedProductIds: [given.cap.id] });

    expect(await products.findSuggestionIds(given.tee.id)).toEqual([given.cap.id]);
    const entry = await prisma.auditLogEntry.findFirst({ where: { action: "product.suggestions_updated" } });
    expect(entry).toMatchObject({ entityId: given.tee.id, before: { suggestedProductIds: [] }, after: { suggestedProductIds: [given.cap.id] } });
  });

  it("rolls back and journals nothing when the selection is refused", async () => {
    await expect(catalog.setProductSuggestions.execute({ actor, productId: given.tee.id, suggestedProductIds: [given.draft.id] })).rejects.toBeInstanceOf(InvalidSuggestions);

    expect(await products.findSuggestionIds(given.tee.id)).toEqual([]);
    expect(await prisma.auditLogEntry.count()).toBe(0);
  });

  it("gives the editor and the product modal the ordered identifiers", async () => {
    await products.setSuggestions(given.tee.id, [given.cap.id, given.hoodie.id]);

    expect((await catalog.queries.productForEditor(given.tee.id))?.suggestedProductIds).toEqual([given.cap.id, given.hoodie.id]);
    const detail = await new PrismaStorefrontQueries(prisma).detail(given.tee.slug, new Date("2026-12-14T10:00:00Z"));
    expect(detail?.suggestedProductIds).toEqual([given.cap.id, given.hoodie.id]);
  });

  it("drops the suggestions of a product removed from the database", async () => {
    await products.setSuggestions(given.tee.id, [given.cap.id]);

    await prisma.product.delete({ where: { id: given.cap.id } });

    expect(await products.findSuggestionIds(given.tee.id)).toEqual([]);
  });
});
