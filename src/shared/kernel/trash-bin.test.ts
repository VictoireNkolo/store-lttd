import { describe, expect, it } from "vitest";
import { RestoreBlocked, SingleKindTrashBin, TrashItemNotFound, type TrashedRecord, type TrashStore } from "./trash-bin";

type Thing = { id: string; name: string; reference: string };

class InMemoryThingStore implements TrashStore<Thing> {
  readonly restored: { id: string; actorId: string; asHidden: boolean }[] = [];
  constructor(private readonly items: TrashedRecord<Thing>[]) {}

  async listTrashed() {
    return this.items;
  }
  async findTrashed(id: string) {
    return this.items.find((item) => item.record.id === id) ?? null;
  }
  async restore(id: string, actorId: string, options: { asHidden: boolean }) {
    this.restored.push({ id, actorId, asHidden: options.asHidden });
  }
}

const actor = { userId: "user-1" };
const deletedAt = new Date("2026-12-10T08:00:00Z");

function setup(options: { blocks?: { code: string; name: string }[]; hidden?: boolean } = {}) {
  const store = new InMemoryThingStore([{ record: { id: "t1", name: "Chose", reference: "REF-1" }, deletedAt }]);
  const entries: Record<string, unknown>[] = [];
  const bin = new SingleKindTrashBin<Thing>({
    kind: "thing",
    auditModule: "things",
    store,
    auditLog: { record: async (entry) => void entries.push(entry) },
    describe: (record) => ({ name: record.name, detail: record.reference }),
    blocks: async () => options.blocks ?? [],
    mustComeBackHidden: async () => options.hidden ?? false,
  });
  return { bin, store, entries };
}

describe("SingleKindTrashBin", () => {
  it("[BO-03.4] lists the trashed items with their kind, name, detail and deletion date", async () => {
    expect(await setup().bin.list()).toEqual([{ kind: "thing", id: "t1", name: "Chose", detail: "REF-1", deletedAt }]);
  });

  it("[BO-03.4] restores an item and journals it before and after", async () => {
    const { bin, store, entries } = setup();

    expect(await bin.restore(actor, "thing", "t1")).toEqual({ name: "Chose", hidden: false });

    expect(store.restored).toEqual([{ id: "t1", actorId: "user-1", asHidden: false }]);
    expect(entries).toEqual([
      { userId: "user-1", action: "thing.restored", module: "things", entityType: "thing", entityId: "t1", before: { deletedAt: deletedAt.toISOString() }, after: { deletedAt: null } },
    ]);
  });

  it("[BO-03.4] brings back hidden an item that no longer passes its control, and says so in the journal", async () => {
    const { bin, store, entries } = setup({ hidden: true });

    expect(await bin.restore(actor, "thing", "t1")).toEqual({ name: "Chose", hidden: true });

    expect(store.restored[0]).toMatchObject({ asHidden: true });
    expect(entries[0]).toMatchObject({ after: { deletedAt: null, hidden: true } });
  });

  it("[BO-03.4] refuses to restore while a dependency is in the trash, and changes nothing", async () => {
    const { bin, store, entries } = setup({ blocks: [{ code: "categoryInTrash", name: "Hommes" }] });

    await expect(bin.restore(actor, "thing", "t1")).rejects.toMatchObject({ blocks: [{ code: "categoryInTrash", name: "Hommes" }] });
    await expect(bin.restore(actor, "thing", "t1")).rejects.toBeInstanceOf(RestoreBlocked);
    expect(store.restored).toEqual([]);
    expect(entries).toEqual([]);
  });

  it("refuses an unknown item and a kind the bin does not hold", async () => {
    const { bin } = setup();

    await expect(bin.restore(actor, "thing", "missing")).rejects.toBeInstanceOf(TrashItemNotFound);
    await expect(bin.restore(actor, "other", "t1")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("uses the journal action given by the module", async () => {
    const store = new InMemoryThingStore([{ record: { id: "t1", name: "Chose", reference: "R" }, deletedAt }]);
    const entries: Record<string, unknown>[] = [];
    const bin = new SingleKindTrashBin<Thing>({
      kind: "thing",
      action: "thing.restored_from_trash",
      auditModule: "things",
      store,
      auditLog: { record: async (entry) => void entries.push(entry) },
      describe: (record) => ({ name: record.name, detail: null }),
      mustComeBackHidden: async () => false,
    });

    await bin.restore(actor, "thing", "t1");

    expect(entries[0]).toMatchObject({ action: "thing.restored_from_trash" });
  });
});
