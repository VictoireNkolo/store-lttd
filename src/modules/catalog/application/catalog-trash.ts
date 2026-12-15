import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { DomainError } from "@/shared/kernel/errors";
import type { CatalogTrash, RestoreBlock, TrashedItem, TrashKind } from "../ports/catalog-trash";
import { CatalogItemNotFound } from "./catalog-errors";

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

  // Brings an item back, unless it depends on another one that is still in the trash (BO-03.4).
  async restore(actor: Actor, kind: TrashKind, id: string): Promise<void> {
    const { trash, auditLog } = this.deps;
    const item = await trash.find(kind, id);
    if (!item) throw new CatalogItemNotFound(kind);
    const blocks = await trash.restoreBlocks(kind, id);
    if (blocks.length > 0) throw new RestoreBlocked(blocks);

    await trash.restore(kind, id, actor.userId);
    await auditLog.record({
      userId: actor.userId,
      action: `${kind}.restored`,
      module: AUDIT_MODULE[kind],
      entityType: kind,
      entityId: id,
      before: { deletedAt: item.deletedAt.toISOString() },
      after: { deletedAt: null },
    });
  }
}
