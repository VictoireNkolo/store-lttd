import { DomainError } from "./errors";

// A bulk action never touches more items than a page of a list shows, with some room for several pages (BO-03.2).
export const MAX_BULK_ITEMS = 100;

// Publish, hide or delete: the actions of the lists of partners, ambassadors and rewards.
export const BULK_PUBLICATION_ACTIONS = ["publish", "hide", "delete"] as const;
export type BulkPublicationAction = (typeof BULK_PUBLICATION_ACTIONS)[number];
export const PUBLICATION_STATUS_OF = { publish: "published", hide: "hidden" } as const;

export type BulkFailure = { id: string; name: string; code: string };
export type BulkResult = { done: string[]; failed: BulkFailure[] };

type BulkItem = { name: string };

// Runs one action over several items, each on its own with the rules of a single action: an item that is missing or
// refused (a domain error) is reported with its reason, and the others go on. Any other error is a bug and stops.
export async function runBulk<T extends BulkItem>(
  ids: readonly string[],
  load: (id: string) => Promise<T | null>,
  apply: (id: string, item: T) => Promise<void>,
): Promise<BulkResult> {
  const result: BulkResult = { done: [], failed: [] };
  for (const id of [...new Set(ids)].slice(0, MAX_BULK_ITEMS)) {
    const item = await load(id);
    if (!item) {
      result.failed.push({ id, name: id, code: "NOT_FOUND" });
      continue;
    }
    try {
      await apply(id, item);
      result.done.push(id);
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      result.failed.push({ id, name: item.name, code: error.code });
    }
  }
  return result;
}
