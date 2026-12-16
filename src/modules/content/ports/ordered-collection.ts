export type MoveDirection = "up" | "down";

// A list of administrable items that the team orders by hand (menus, slides, banners, reassurance…).
export interface OrderedCollection<Item extends { id: string }, Input> {
  list(): Promise<Item[]>;
  find(id: string): Promise<Item | null>;
  // Creates at the end of the list when `id` is null; returns the identifier.
  save(id: string | null, input: Input, actorId: string): Promise<string>;
  delete(id: string): Promise<void>;
  // Swaps with the previous or next sibling; nothing happens at the ends of the list.
  move(id: string, direction: MoveDirection): Promise<void>;
  // New order of the items that are ordered together (drag and drop): every one of them exactly once, from first to
  // last. Anything else is refused with `ItemOrderStale`.
  reorder(orderedIds: readonly string[]): Promise<void>;
}
