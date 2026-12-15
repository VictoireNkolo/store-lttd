import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { DomainError } from "@/shared/kernel/errors";
import type { CatalogTrash, RestoreBlock, TrashedItem, TrashKind } from "../ports/catalog-trash";
import { CatalogItemNotFound } from "./catalog-errors";
import { checkPublication } from "./publication-check";

export class RestoreBlocked extends DomainError {
  constructor(readonly blocks: RestoreBlock[]) {
    super("RESTORE_BLOCKED", "The item depends on another item that is still in the trash.");
  }
}

type Actor = { userId: string };

// Audit module of each kind: the permission that governs the item (docs/back-office/02).
const AUDIT_MODULE: Record<TrashKind, string> = { product: "products", series: "series", category: "categories", brand: "series", categoryType: "categories" };

export class CatalogTrashAdmin {
  constructor(private readonly deps: { trash: CatalogTrash; auditLog: AuditLog }) {}

  list(): Promise<TrashedItem[]> {
    return this.deps.trash.list();
  }

  // Brings an item back, unless it depends on another one that is still in the trash (BO-03.4). A product that was
  // published comes back published only if it still passes the publication check (the images or a required category
  // may have been purged meanwhile): otherwise it comes back hidden, and the result says so.
  async restore(actor: Actor, kind: TrashKind, id: string): Promise<{ name: string; hidden: boolean }> {
    const { trash, auditLog } = this.deps;
    const item = await trash.find(kind, id);
    if (!item) throw new CatalogItemNotFound(kind);
    const blocks = await trash.restoreBlocks(kind, id);
    if (blocks.length > 0) throw new RestoreBlocked(blocks);

    let hidden = false;
    if (kind === "product") {
      const facts = await trash.productForPublication(id);
      hidden = facts?.status === "published" && checkPublication(facts.candidate, await trash.requiredTypes()).length > 0;
    }

    await trash.restore(kind, id, actor.userId, { asHidden: hidden });
    await auditLog.record({
      userId: actor.userId,
      action: `${kind}.restored`,
      module: AUDIT_MODULE[kind],
      entityType: kind,
      entityId: id,
      before: { deletedAt: item.deletedAt.toISOString() },
      after: hidden ? { deletedAt: null, status: "hidden" } : { deletedAt: null },
    });
    return { name: item.name, hidden };
  }
}
