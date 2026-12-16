import { hasSameMembers } from "@/shared/kernel/sorting";
import { ItemOrderStale } from "../../application/content-errors";
import { reorderedIds } from "../../application/ordering";
import type { MoveDirection, OrderedCollection } from "../../ports/ordered-collection";

// Shared part of the Prisma lists the team orders by hand: moving swaps an item with its neighbour
// among the items it is ordered with, and positions are rewritten as 1..n.
export abstract class PrismaOrderedCollection<Item extends { id: string }, Input> implements OrderedCollection<Item, Input> {
  abstract list(): Promise<Item[]>;
  abstract find(id: string): Promise<Item | null>;
  abstract save(id: string | null, input: Input, actorId: string): Promise<string>;
  abstract delete(id: string): Promise<void>;
  // Identifiers of the items ordered together with `id`, in their current order.
  protected abstract siblingIds(id: string): Promise<string[]>;
  protected abstract setPosition(id: string, position: number): Promise<void>;

  async move(id: string, direction: MoveDirection): Promise<void> {
    const next = reorderedIds(await this.siblingIds(id), id, direction);
    if (!next) return;
    for (const [index, siblingId] of next.entries()) await this.setPosition(siblingId, index + 1);
  }

  async reorder(orderedIds: readonly string[]): Promise<void> {
    const [first] = orderedIds;
    if (first === undefined || !hasSameMembers(await this.siblingIds(first), orderedIds)) throw new ItemOrderStale();
    for (const [index, id] of orderedIds.entries()) await this.setPosition(id, index + 1);
  }
}
