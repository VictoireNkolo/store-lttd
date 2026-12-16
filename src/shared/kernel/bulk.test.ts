import { describe, expect, it } from "vitest";
import { MAX_BULK_ITEMS, runBulk } from "./bulk";
import { DomainError } from "./errors";

class Refused extends DomainError {
  constructor() {
    super("REFUSED", "refused");
  }
}

const load = async (id: string) => (id === "missing" ? null : { name: `Item ${id}` });

describe("bulk runner [BO-03.2]", () => {
  it("applies the action to each item and reports the refused and missing ones with their reason", async () => {
    const applied: string[] = [];
    const result = await runBulk(["a", "b", "missing", "c"], load, async (id) => {
      if (id === "b") throw new Refused();
      applied.push(id);
    });

    expect(result.done).toEqual(["a", "c"]);
    expect(result.failed).toEqual([
      { id: "b", name: "Item b", code: "REFUSED" },
      { id: "missing", name: "missing", code: "NOT_FOUND" },
    ]);
    expect(applied).toEqual(["a", "c"]);
  });

  it("ignores duplicates and never goes over the ceiling", async () => {
    const ids = Array.from({ length: MAX_BULK_ITEMS + 20 }, (_, index) => `id-${index}`);
    const result = await runBulk([...ids, "id-0"], load, async () => undefined);
    expect(result.done).toHaveLength(MAX_BULK_ITEMS);
  });

  it("does not hide a bug", async () => {
    await expect(
      runBulk(["a"], load, async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
  });
});
