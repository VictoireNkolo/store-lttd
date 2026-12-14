import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryCatalogLookup, InMemoryProductRepository, aProductDraft } from "../testing/in-memory-catalog";
import { CatalogItemNotFound, InvalidSuggestions } from "./catalog-errors";
import { MAX_SUGGESTIONS, SetProductSuggestions } from "./product-suggestions";

const actor = { userId: "user-1" };

describe("SetProductSuggestions", () => {
  let products: InMemoryProductRepository;
  let auditLog: InMemoryAuditLog;
  let setSuggestions: SetProductSuggestions;

  beforeEach(() => {
    products = new InMemoryProductRepository(new InMemoryCatalogLookup());
    auditLog = new InMemoryAuditLog();
    setSuggestions = new SetProductSuggestions({ products, auditLog });
  });

  async function aProduct(ref: string, status: "draft" | "published" = "published"): Promise<string> {
    const id = await products.create(aProductDraft({ ref, slug: ref.toLowerCase() }));
    products.given(id, { status });
    return id;
  }

  async function rejection(promise: Promise<unknown>): Promise<string> {
    const error = await promise.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(InvalidSuggestions);
    return (error as InvalidSuggestions).reason;
  }

  it("saves the hand-picked suggestions in the chosen order and journals before / after", async () => {
    const tee = await aProduct("LTDD-TS-001");
    const hoodie = await aProduct("LTDD-HD-001");
    const cap = await aProduct("LTDD-CA-001");

    await setSuggestions.execute({ actor, productId: tee, suggestedProductIds: [cap, hoodie] });
    await setSuggestions.execute({ actor, productId: tee, suggestedProductIds: [hoodie] });

    expect(await products.findSuggestionIds(tee)).toEqual([hoodie]);
    expect(auditLog.entries.at(-1)).toMatchObject({
      action: "product.suggestions_updated",
      module: "products",
      entityType: "Product",
      entityId: tee,
      before: { suggestedProductIds: [cap, hoodie] },
      after: { suggestedProductIds: [hoodie] },
    });
  });

  it("clears the selection, which brings back the automatic suggestions", async () => {
    const tee = await aProduct("LTDD-TS-001");
    const hoodie = await aProduct("LTDD-HD-001");
    await setSuggestions.execute({ actor, productId: tee, suggestedProductIds: [hoodie] });

    await setSuggestions.execute({ actor, productId: tee, suggestedProductIds: [] });

    expect(await products.findSuggestionIds(tee)).toEqual([]);
  });

  it("writes nothing and journals nothing when the selection is unchanged", async () => {
    const tee = await aProduct("LTDD-TS-001");
    const hoodie = await aProduct("LTDD-HD-001");
    await setSuggestions.execute({ actor, productId: tee, suggestedProductIds: [hoodie] });

    await setSuggestions.execute({ actor, productId: tee, suggestedProductIds: [hoodie] });

    expect(auditLog.actions()).toEqual(["product.suggestions_updated"]);
  });

  it("refuses a product that suggests itself", async () => {
    const tee = await aProduct("LTDD-TS-001");

    expect(await rejection(setSuggestions.execute({ actor, productId: tee, suggestedProductIds: [tee] }))).toBe("self");
  });

  it("refuses the same product twice", async () => {
    const tee = await aProduct("LTDD-TS-001");
    const hoodie = await aProduct("LTDD-HD-001");

    expect(await rejection(setSuggestions.execute({ actor, productId: tee, suggestedProductIds: [hoodie, hoodie] }))).toBe("duplicate");
  });

  it(`refuses more than ${MAX_SUGGESTIONS} suggestions`, async () => {
    const tee = await aProduct("LTDD-TS-001");
    const others = await Promise.all(Array.from({ length: MAX_SUGGESTIONS + 1 }, (_, index) => aProduct(`LTDD-HD-${String(index).padStart(3, "0")}`)));

    expect(await rejection(setSuggestions.execute({ actor, productId: tee, suggestedProductIds: others }))).toBe("tooMany");
    await setSuggestions.execute({ actor, productId: tee, suggestedProductIds: others.slice(0, MAX_SUGGESTIONS) });
    expect(await products.findSuggestionIds(tee)).toHaveLength(MAX_SUGGESTIONS);
  });

  it("refuses an unknown or deleted product", async () => {
    const tee = await aProduct("LTDD-TS-001");

    expect(await rejection(setSuggestions.execute({ actor, productId: tee, suggestedProductIds: ["missing"] }))).toBe("unknown");
  });

  it("refuses to add an unpublished product, but keeps one already chosen that was unpublished since", async () => {
    const tee = await aProduct("LTDD-TS-001");
    const draft = await aProduct("LTDD-HD-001", "draft");
    const hoodie = await aProduct("LTDD-HD-002");

    expect(await rejection(setSuggestions.execute({ actor, productId: tee, suggestedProductIds: [draft] }))).toBe("unpublished");

    await setSuggestions.execute({ actor, productId: tee, suggestedProductIds: [hoodie] });
    products.given(hoodie, { status: "hidden" });
    const cap = await aProduct("LTDD-CA-001");
    await setSuggestions.execute({ actor, productId: tee, suggestedProductIds: [cap, hoodie] });

    expect(await products.findSuggestionIds(tee)).toEqual([cap, hoodie]);
  });

  it("refuses an unknown product to edit", async () => {
    await expect(setSuggestions.execute({ actor, productId: "missing", suggestedProductIds: [] })).rejects.toBeInstanceOf(CatalogItemNotFound);
  });
});
