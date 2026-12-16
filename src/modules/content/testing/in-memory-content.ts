import { hasSameMembers } from "@/shared/kernel/sorting";
import { ItemOrderStale } from "../application/content-errors";
import type { FooterConfigRecord, MenuEntryInput, MenuEntryRecord } from "../application/navigation";
import { DEFAULT_FOOTER } from "../application/navigation";
import type { NavigationRepository } from "../ports/navigation-repository";
import type { MoveDirection, OrderedCollection } from "../ports/ordered-collection";

type Stored<Item> = Item & { position: number };

// In-memory list ordered by `position`; `siblingKey` tells which items are ordered together.
export class InMemoryOrderedCollection<Item extends { id: string }, Input extends object> implements OrderedCollection<Item, Input> {
  readonly rows: Stored<Item>[] = [];
  private sequence = 0;

  constructor(
    private readonly build: (id: string, input: Input) => Item,
    private readonly siblingKey: (row: Item) => string = () => "all",
  ) {}

  async list(): Promise<Item[]> {
    return [...this.rows].sort((a, b) => a.position - b.position);
  }

  async find(id: string): Promise<Item | null> {
    return this.rows.find((row) => row.id === id) ?? null;
  }

  async save(id: string | null, input: Input, _actorId?: string): Promise<string> {
    const existing = id ? this.rows.find((row) => row.id === id) : undefined;
    if (existing) {
      Object.assign(existing, this.build(existing.id, input), { position: existing.position });
      return existing.id;
    }
    this.sequence += 1;
    const created = { ...this.build(`item-${this.sequence}`, input), position: this.sequence };
    this.rows.push(created as Stored<Item>);
    return created.id;
  }

  async delete(id: string): Promise<void> {
    const index = this.rows.findIndex((row) => row.id === id);
    if (index >= 0) this.rows.splice(index, 1);
  }

  async move(id: string, direction: MoveDirection): Promise<void> {
    const row = this.rows.find((candidate) => candidate.id === id);
    if (!row) return;
    const siblings = this.rows.filter((candidate) => this.siblingKey(candidate) === this.siblingKey(row)).sort((a, b) => a.position - b.position);
    const index = siblings.indexOf(row);
    const other = siblings[direction === "up" ? index - 1 : index + 1];
    if (!other) return;
    [row.position, other.position] = [other.position, row.position];
  }

  async reorder(orderedIds: readonly string[]): Promise<void> {
    const row = this.rows.find((candidate) => candidate.id === orderedIds[0]);
    const siblings = row ? this.rows.filter((candidate) => this.siblingKey(candidate) === this.siblingKey(row)) : [];
    if (!row || !hasSameMembers(siblings.map((sibling) => sibling.id), orderedIds)) throw new ItemOrderStale();
    const positions = siblings.map((sibling) => sibling.position).sort((a, b) => a - b);
    orderedIds.forEach((id, index) => {
      const target = this.rows.find((candidate) => candidate.id === id);
      if (target) target.position = positions[index] as number;
    });
  }
}

export class InMemoryNavigationRepository implements NavigationRepository {
  readonly entries = new InMemoryOrderedCollection<MenuEntryRecord, MenuEntryInput>(
    (id, input) => ({ id, position: 0, ...input }),
    (row) => `${row.placement}:${row.parentId ?? ""}`,
  );
  footerValues: FooterConfigRecord = { ...DEFAULT_FOOTER };

  async footer(): Promise<FooterConfigRecord> {
    return { ...this.footerValues };
  }

  async saveFooter(values: Partial<FooterConfigRecord>): Promise<void> {
    this.footerValues = { ...this.footerValues, ...values };
  }
}
