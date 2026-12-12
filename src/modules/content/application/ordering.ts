// Identifiers in their new order after moving `id` one place up or down; null when it cannot move.
export function reorderedIds(ordered: readonly string[], id: string, direction: "up" | "down"): string[] | null {
  const index = ordered.indexOf(id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= ordered.length) return null;
  const next = [...ordered];
  [next[index], next[target]] = [next[target] as string, next[index] as string];
  return next;
}
