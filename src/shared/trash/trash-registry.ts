import type { RefreshTargets } from "@/shared/kernel/refresh-targets";
import { TrashItemNotFound, type RestoreOutcome, type TrashEntry } from "@/shared/kernel/trash-bin";

// What a module hands to the trash screen: the kinds of items it holds, each with the permission that governs it
// (docs/back-office/02), what to refresh once one is back, and its own `TrashBin` already wired to the database.
export type TrashModule<P extends string> = {
  kinds: Readonly<Record<string, P>>;
  refresh: RefreshTargets;
  list(): Promise<TrashEntry[]>;
  restore(actor: { userId: string }, kind: string, id: string): Promise<RestoreOutcome>;
};

// The policy of `/admin/corbeille` (BO-03.4), free of any framework: which modules are asked, which entries a person
// may see, in what order, and where a restoration is sent. Rights are decided by the caller (`canRead`, and the
// permission returned by `permissionOf` for the right to manage); this class never reads a session.
export class TrashRegistry<P extends string> {
  constructor(private readonly modules: readonly TrashModule<P>[]) {}

  kinds(): string[] {
    return this.modules.flatMap((module) => Object.keys(module.kinds));
  }

  // The permission that governs a kind of item; null for a kind that no module holds.
  permissionOf(kind: string): P | null {
    return this.moduleOf(kind)?.kinds[kind] ?? null;
  }

  // Every permission that governs a kind of item.
  permissions(): P[] {
    return [...new Set(this.modules.flatMap((module) => Object.values(module.kinds)))];
  }

  // What the person may read, most recently deleted first. A module none of whose kinds is readable is not queried.
  async list(canRead: (permission: P) => boolean): Promise<TrashEntry[]> {
    const readable = this.modules.filter((module) => Object.values(module.kinds).some(canRead));
    const entries = (await Promise.all(readable.map((module) => module.list()))).flat();
    return entries
      .filter((entry) => {
        const permission = this.permissionOf(entry.kind);
        return permission !== null && canRead(permission);
      })
      .sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime());
  }

  // The caller has checked the right to manage the kind.
  restore(actor: { userId: string }, kind: string, id: string): Promise<RestoreOutcome> {
    const holder = this.moduleOf(kind);
    if (!holder) throw new TrashItemNotFound(kind);
    return holder.restore(actor, kind, id);
  }

  // The caches and screens to refresh once an item of that kind is back; nothing for an unknown kind.
  refreshOf(kind: string): RefreshTargets {
    return this.moduleOf(kind)?.refresh ?? { tags: [], paths: [] };
  }

  private moduleOf(kind: string): TrashModule<P> | undefined {
    return this.modules.find((module) => Object.hasOwn(module.kinds, kind));
  }
}
