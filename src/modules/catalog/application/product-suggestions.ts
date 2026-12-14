import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { ProductRepository } from "../ports/product-repository";
import { CatalogItemNotFound, InvalidSuggestions } from "./catalog-errors";

// Cards of the "Suggestions" row of the product modal (docs/front-office/04 §2).
export const DISPLAYED_SUGGESTIONS = 4;
// The modal shows the first visible ones; the others stand in when one is unpublished.
export const MAX_SUGGESTIONS = 8;

type Dependencies = { products: ProductRepository; auditLog: AuditLog };

// Hand-picked suggestions of the product modal (decision of 12 Dec 2026, docs/back-office/05 §6).
export class SetProductSuggestions {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: { actor: { userId: string }; productId: string; suggestedProductIds: string[] }): Promise<void> {
    const { products, auditLog } = this.deps;
    const ids = input.suggestedProductIds;
    if (!(await products.findDraft(input.productId))) throw new CatalogItemNotFound("Product");
    if (ids.includes(input.productId)) throw new InvalidSuggestions("self");
    if (new Set(ids).size !== ids.length) throw new InvalidSuggestions("duplicate");
    if (ids.length > MAX_SUGGESTIONS) throw new InvalidSuggestions("tooMany");

    const before = await products.findSuggestionIds(input.productId);
    const published = new Map((await products.publicationOf(ids)).map((item) => [item.id, item.published]));
    for (const id of ids) {
      if (!published.has(id)) throw new InvalidSuggestions("unknown");
      // A product unpublished after being chosen stays in the list: the storefront skips it.
      if (!published.get(id) && !before.includes(id)) throw new InvalidSuggestions("unpublished");
    }
    if (before.length === ids.length && before.every((id, index) => id === ids[index])) return;

    await products.setSuggestions(input.productId, ids);
    await auditLog.record({
      userId: input.actor.userId,
      action: "product.suggestions_updated",
      module: "products",
      entityType: "Product",
      entityId: input.productId,
      before: { suggestedProductIds: before },
      after: { suggestedProductIds: ids },
    });
  }
}
