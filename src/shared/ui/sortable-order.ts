// Pure ordering rules of the sortable lists (docs/back-office/03 §2): the keyboard buttons and the drag and drop
// both end in a new list of identifiers.

export function moveBy(ids: readonly string[], id: string, delta: -1 | 1): string[] {
  const from = ids.indexOf(id);
  const to = from + delta;
  if (from === -1 || to < 0 || to >= ids.length) return [...ids];
  return moveTo(ids, id, to);
}

export function moveTo(ids: readonly string[], id: string, index: number): string[] {
  const from = ids.indexOf(id);
  if (from === -1 || index < 0 || index >= ids.length) return [...ids];
  const next = [...ids];
  next.splice(from, 1);
  next.splice(index, 0, id);
  return next;
}

export function sameOrder(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}
