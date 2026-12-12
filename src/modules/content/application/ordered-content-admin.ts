import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { MoveDirection, OrderedCollection } from "../ports/ordered-collection";
import { ContentItemNotFound } from "./content-errors";

export type ContentActor = { userId: string };

type AuditTarget = { module: string; entity: string };

// Create, update, delete and reorder of one administrable list, each write recorded in the journal.
export class OrderedContentAdmin<Item extends { id: string }, Input extends object> {
  constructor(
    private readonly collection: OrderedCollection<Item, Input>,
    private readonly auditLog: AuditLog,
    private readonly target: AuditTarget,
  ) {}

  async save(actor: ContentActor, id: string | null, input: Input): Promise<string> {
    const before = id ? await this.collection.find(id) : null;
    if (id && !before) throw new ContentItemNotFound(this.target.entity);
    const savedId = await this.collection.save(id, input, actor.userId);
    await this.auditLog.record({
      userId: actor.userId,
      action: `${this.target.entity}.${id ? "updated" : "created"}`,
      module: this.target.module,
      entityType: this.target.entity,
      entityId: savedId,
      before: before ? { ...before } : undefined,
      after: { ...input } as Record<string, unknown>,
    });
    return savedId;
  }

  async delete(actor: ContentActor, id: string): Promise<void> {
    const before = await this.collection.find(id);
    if (!before) throw new ContentItemNotFound(this.target.entity);
    await this.collection.delete(id);
    await this.auditLog.record({
      userId: actor.userId,
      action: `${this.target.entity}.deleted`,
      module: this.target.module,
      entityType: this.target.entity,
      entityId: id,
      before: { ...before },
    });
  }

  async move(actor: ContentActor, id: string, direction: MoveDirection): Promise<void> {
    if (!(await this.collection.find(id))) throw new ContentItemNotFound(this.target.entity);
    await this.collection.move(id, direction);
    await this.auditLog.record({
      userId: actor.userId,
      action: `${this.target.entity}.reordered`,
      module: this.target.module,
      entityType: this.target.entity,
      entityId: id,
      after: { direction },
    });
  }
}
