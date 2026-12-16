import { describe, expect, it } from "vitest";
import { RestoreBlocked, TrashItemNotFound, type TrashEntry } from "@/shared/kernel/trash-bin";
import { TrashRegistry, type TrashModule } from "./trash-registry";

type Permission = "products" | "campaigns" | "delivery";

const entry = (kind: string, id: string, day: number): TrashEntry => ({ kind, id, name: id, detail: null, deletedAt: new Date(Date.UTC(2026, 11, day)) });

function aModule(kinds: Record<string, Permission>, entries: TrashEntry[], refresh = { tags: ["t"], paths: ["/p"] }) {
  const calls = { list: 0, restored: [] as string[] };
  const trashModule: TrashModule<Permission> = {
    kinds,
    refresh,
    list: async () => {
      calls.list += 1;
      return entries;
    },
    restore: async (_actor, kind, id) => {
      calls.restored.push(`${kind}:${id}`);
      return { name: id, hidden: false };
    },
  };
  return { module: trashModule, calls };
}

function setup() {
  const catalog = aModule({ product: "products", category: "products" }, [entry("product", "p1", 2), entry("category", "c1", 9)], { tags: ["products"], paths: ["/admin/produits"] });
  const campaigns = aModule({ campaign: "campaigns" }, [entry("campaign", "k1", 5)], { tags: ["campaigns", "home"], paths: ["/admin/soldes"] });
  const delivery = aModule({ deliveryZone: "delivery" }, [entry("deliveryZone", "z1", 7)]);
  return { catalog, campaigns, delivery, registry: new TrashRegistry([catalog.module, campaigns.module, delivery.module]) };
}

describe("TrashRegistry", () => {
  it("[BO-03.4] lists the entries of every module the person can read, most recently deleted first", async () => {
    const { registry } = setup();

    const entries = await registry.list(() => true);

    expect(entries.map((item) => item.id)).toEqual(["c1", "z1", "k1", "p1"]);
  });

  it("[BO-03.4] does not even query a module the person can not read, and keeps only the readable kinds", async () => {
    const { registry, catalog, campaigns, delivery } = setup();

    const entries = await registry.list((permission) => permission === "campaigns");

    expect(entries.map((item) => item.id)).toEqual(["k1"]);
    expect([catalog.calls.list, campaigns.calls.list, delivery.calls.list]).toEqual([0, 1, 0]);
  });

  it("drops an entry of a kind that its module does not declare", async () => {
    const stray = aModule({ campaign: "campaigns" }, [entry("campaign", "k1", 5), entry("ghost", "g1", 6)]);

    expect((await new TrashRegistry([stray.module]).list(() => true)).map((item) => item.id)).toEqual(["k1"]);
  });

  it("[BO-02.1] tells the permission that governs a kind, and none for an unknown kind", () => {
    const { registry } = setup();

    expect(registry.permissionOf("deliveryZone")).toBe("delivery");
    expect(registry.permissionOf("category")).toBe("products");
    expect(registry.permissionOf("toString")).toBeNull();
    expect(registry.permissionOf("unknown")).toBeNull();
    expect(registry.permissions().sort()).toEqual(["campaigns", "delivery", "products"]);
    expect(registry.kinds()).toEqual(["product", "category", "campaign", "deliveryZone"]);
  });

  it("[BO-03.4] sends a restoration to the module that holds the kind, and refuses an unknown kind", async () => {
    const { registry, campaigns, catalog } = setup();

    expect(await registry.restore({ userId: "u1" }, "campaign", "k1")).toEqual({ name: "k1", hidden: false });

    expect(campaigns.calls.restored).toEqual(["campaign:k1"]);
    expect(catalog.calls.restored).toEqual([]);
    expect(() => registry.restore({ userId: "u1" }, "unknown", "x")).toThrow(TrashItemNotFound);
  });

  it("gives the module's own refresh targets, and nothing for an unknown kind", () => {
    const { registry } = setup();

    expect(registry.refreshOf("campaign")).toEqual({ tags: ["campaigns", "home"], paths: ["/admin/soldes"] });
    expect(registry.refreshOf("unknown")).toEqual({ tags: [], paths: [] });
  });

  it("lets a blocked restoration reach the caller untouched", async () => {
    const blocking = aModule({ product: "products" }, []);
    blocking.module.restore = async () => {
      throw new RestoreBlocked([{ code: "seriesInTrash", name: "Horloges" }]);
    };

    await expect(new TrashRegistry([blocking.module]).restore({ userId: "u1" }, "product", "p1")).rejects.toBeInstanceOf(RestoreBlocked);
  });
});
