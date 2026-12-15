import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { DomainError } from "@/shared/kernel/errors";
import type { CatalogTrash } from "../ports/catalog-trash";
import type { ProductRepository } from "../ports/product-repository";
import { ProductNotPublishable } from "./catalog-errors";
import type { PublicationIssue } from "./publication-check";
import type { ProductStatus } from "./product";

export const BULK_ACTIONS = ["publish", "hide", "archive", "delete"] as const;
export type BulkAction = (typeof BULK_ACTIONS)[number];

// A bulk action never touches more items than a page of the list shows, with some room for several pages.
export const MAX_BULK_ITEMS = 100;

const TARGET_STATUS: Record<Exclude<BulkAction, "delete">, ProductStatus> = { publish: "published", hide: "hidden", archive: "archived" };

export type BulkFailure = { id: string; name: string; code: string; issues?: PublicationIssue[] };
export type BulkResult = { done: string[]; failed: BulkFailure[] };

type StatusChanger = { execute(input: { actor: { userId: string }; productId: string; status: ProductStatus }): Promise<void> };

// Publish, hide, archive or delete several products at once (BO-03.2). Each product is handled on its own, with
// the rules of a single action (publication check, journal), and the result tells which ones were refused and why.
export class BulkProductActions {
  constructor(private readonly deps: { products: ProductRepository; changeStatus: StatusChanger; trash: CatalogTrash; auditLog: AuditLog }) {}

  async execute(input: { actor: { userId: string }; action: BulkAction; productIds: string[] }): Promise<BulkResult> {
    const ids = [...new Set(input.productIds)].slice(0, MAX_BULK_ITEMS);
    const result: BulkResult = { done: [], failed: [] };

    for (const id of ids) {
      const product = await this.deps.products.findDraft(id);
      if (!product) {
        result.failed.push({ id, name: id, code: "NOT_FOUND" });
        continue;
      }
      try {
        await this.apply(input.actor, input.action, id, product.status, product.name);
        result.done.push(id);
      } catch (error) {
        if (!(error instanceof DomainError)) throw error;
        result.failed.push({ id, name: product.name, code: error.code, issues: error instanceof ProductNotPublishable ? error.issues : undefined });
      }
    }
    return result;
  }

  private async apply(actor: { userId: string }, action: BulkAction, id: string, current: ProductStatus, name: string): Promise<void> {
    if (action === "delete") {
      await this.deps.trash.trashProduct(id, actor.userId);
      await this.deps.auditLog.record({
        userId: actor.userId,
        action: "product.deleted",
        module: "products",
        entityType: "Product",
        entityId: id,
        before: { name, status: current },
        after: { deletedAt: "trash" },
      });
      return;
    }
    const status = TARGET_STATUS[action];
    if (status === current) return;
    await this.deps.changeStatus.execute({ actor, productId: id, status });
  }
}
