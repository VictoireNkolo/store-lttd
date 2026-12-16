import { DomainError } from "./errors";

// The trash of the administration (BO-03.4): what a module exposes so that `/admin/corbeille` can list its items in
// logical deletion (`deletedAt`) and bring them back. The purge after the trash duration is `TrashSource` (./trash).

export type TrashEntry = {
  kind: string;
  id: string;
  name: string;
  // Reference, brand or type: a short hint to tell two items with the same name apart.
  detail: string | null;
  deletedAt: Date;
};

// Why an item cannot come back yet: something it depends on is itself in the trash.
export type RestoreBlock = { code: string; name: string };

// `hidden`: the item no longer passes the control of its module and came back hidden (or disabled), not live.
export type RestoreOutcome = { name: string; hidden: boolean };

export class RestoreBlocked extends DomainError {
  constructor(readonly blocks: RestoreBlock[]) {
    super("RESTORE_BLOCKED", "The item depends on another item that is still in the trash.");
  }
}

export class TrashItemNotFound extends DomainError {
  constructor(kind: string) {
    super("NOT_FOUND", `${kind} not found in the trash.`);
  }
}

type Actor = { userId: string };

// Public port of a module for the trash screen. Reading is filtered by the read right of the module and restoring
// needs its manage right: both are checked by the caller, on the server, for every kind (see `kinds`).
export interface TrashBin {
  readonly kinds: readonly string[];
  list(): Promise<TrashEntry[]>;
  restore(actor: Actor, kind: string, id: string): Promise<RestoreOutcome>;
}

export type TrashedRecord<T> = { record: T; deletedAt: Date };

// Right-hand side of a module's trash: the records in logical deletion, and their restoration.
export interface TrashStore<T> {
  listTrashed(): Promise<TrashedRecord<T>[]>;
  findTrashed(id: string): Promise<TrashedRecord<T> | null>;
  // `asHidden`: the item comes back unpublished (hidden or disabled, according to the module).
  restore(id: string, actorId: string, options: { asHidden: boolean }): Promise<void>;
}

type Journal = {
  record(entry: { userId: string | null; action: string; module: string; entityType: string; entityId: string; before?: Record<string, unknown>; after?: Record<string, unknown> }): Promise<void>;
};

type SingleKindDependencies<T extends { id: string }> = {
  kind: string;
  // Journal action; `<kind>.restored` unless that name already means something else in the module.
  action?: string;
  // Permission module of the journal entry (docs/back-office/02).
  auditModule: string;
  store: TrashStore<T>;
  auditLog: Journal;
  describe(record: T): { name: string; detail: string | null };
  // Dependencies that keep the item in the trash (something it needs is itself trashed).
  blocks?(record: T): Promise<RestoreBlock[]>;
  // The module's own control (publication check, consent, media…): true when the item must come back hidden.
  mustComeBackHidden(record: T): Promise<boolean>;
};

// The trash of a module that has a single kind of item: find, check the dependencies, apply the module's control,
// restore, journal before / after. The module supplies its rules; the sequence is the same everywhere.
export class SingleKindTrashBin<T extends { id: string }> implements TrashBin {
  readonly kinds: readonly string[];

  constructor(private readonly deps: SingleKindDependencies<T>) {
    this.kinds = [deps.kind];
  }

  async list(): Promise<TrashEntry[]> {
    const { kind, store, describe } = this.deps;
    return (await store.listTrashed()).map(({ record, deletedAt }) => ({ kind, id: record.id, ...describe(record), deletedAt }));
  }

  async restore(actor: Actor, kind: string, id: string): Promise<RestoreOutcome> {
    const { store, auditLog, auditModule, describe } = this.deps;
    const trashed = kind === this.deps.kind ? await store.findTrashed(id) : null;
    if (!trashed) throw new TrashItemNotFound(this.deps.kind);

    const blocks = (await this.deps.blocks?.(trashed.record)) ?? [];
    if (blocks.length > 0) throw new RestoreBlocked(blocks);

    const hidden = await this.deps.mustComeBackHidden(trashed.record);
    await store.restore(id, actor.userId, { asHidden: hidden });
    await auditLog.record({
      userId: actor.userId,
      action: this.deps.action ?? `${this.deps.kind}.restored`,
      module: auditModule,
      entityType: this.deps.kind,
      entityId: id,
      before: { deletedAt: trashed.deletedAt.toISOString() },
      after: hidden ? { deletedAt: null, hidden: true } : { deletedAt: null },
    });
    return { name: describe(trashed.record).name, hidden };
  }
}
