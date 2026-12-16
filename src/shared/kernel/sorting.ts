// A new order must name every item of the list once, no more, no less: an order that does not (a list that changed
// meanwhile, a forged request) is refused instead of being half applied.
export function hasSameMembers(current: readonly string[], proposed: readonly string[]): boolean {
  return current.length === proposed.length && new Set(proposed).size === proposed.length && current.every((id) => proposed.includes(id));
}

export type SortSpec<F extends string> = { field: F; direction: "asc" | "desc" };

type SortKey = string | number | boolean | Date | null;

function compareKeys(a: SortKey, b: SortKey): number {
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === "string" && typeof b === "string") return a.localeCompare(b, "fr", { sensitivity: "base", numeric: true });
  return Number(a) - Number(b);
}

// Sorts a list by one of its white-listed columns (BO-03.2), for lists that are small enough to be read whole and for
// the in-memory doubles of the repositories. Empty values (null) always come last, whatever the direction; equal
// values keep their order, so the position order of a list is the tie-break.
export function sortItems<T, F extends string>(items: readonly T[], sort: SortSpec<F>, keys: Record<F, (item: T) => SortKey>): T[] {
  const keyOf = keys[sort.field];
  const sign = sort.direction === "asc" ? 1 : -1;
  return items
    .map((item, index) => ({ item, index, key: keyOf(item) }))
    .sort((left, right) => {
      if (left.key === null || right.key === null) return left.key === right.key ? left.index - right.index : left.key === null ? 1 : -1;
      return compareKeys(left.key, right.key) * sign || left.index - right.index;
    })
    .map((entry) => entry.item);
}
