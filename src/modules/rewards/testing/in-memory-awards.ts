import type { Award, AwardCategory, AwardInput } from "../application/award";
import type { TrashedRecord, TrashStore } from "@/shared/kernel/trash-bin";
import type { AwardRepository, AwardWithCategory } from "../ports/award-repository";

export class InMemoryAwardRepository implements AwardRepository, TrashStore<Award> {
  readonly rows: Award[] = [];
  readonly deleted = new Set<string>();
  readonly categoryRows: AwardCategory[] = [];
  now = new Date("2026-12-12T10:00:00Z");
  private sequence = 0;

  addCategory(name: string): AwardCategory {
    const category: AwardCategory = { id: `category-${this.categoryRows.length + 1}`, name, status: "published", position: this.categoryRows.length };
    this.categoryRows.push(category);
    return category;
  }

  async list(options: { search?: string } = {}): Promise<AwardWithCategory[]> {
    const term = options.search?.toLowerCase();
    return this.rows
      .filter((row) => !this.deleted.has(row.id) && (!term || row.name.toLowerCase().includes(term)))
      .sort((a, b) => a.position - b.position)
      .map((row) => ({ ...row, categoryName: this.categoryRows.find((category) => category.id === row.categoryId)?.name ?? null }));
  }

  async findById(id: string): Promise<Award | null> {
    return this.rows.find((row) => row.id === id && !this.deleted.has(row.id)) ?? null;
  }

  async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    return this.rows.some((row) => row.slug === slug && row.id !== exceptId);
  }

  async save(id: string | null, input: AwardInput): Promise<Award> {
    const existing = id ? this.rows.find((row) => row.id === id) : undefined;
    if (existing) return Object.assign(existing, input, { updatedAt: this.now });
    this.sequence += 1;
    const created: Award = { ...input, id: `award-${this.sequence}`, position: this.rows.length + 1, updatedAt: this.now };
    this.rows.push(created);
    return created;
  }

  async softDelete(id: string): Promise<void> {
    this.deleted.add(id);
    this.deletedAt.set(id, this.now);
  }

  readonly deletedAt = new Map<string, Date>();

  async listTrashed(): Promise<TrashedRecord<Award>[]> {
    return this.rows.filter((row) => this.deleted.has(row.id)).map((row) => ({ record: row, deletedAt: this.deletedAt.get(row.id) ?? this.now }));
  }

  async findTrashed(id: string): Promise<TrashedRecord<Award> | null> {
    return (await this.listTrashed()).find((item) => item.record.id === id) ?? null;
  }

  async restore(id: string, _actorId: string, options: { asHidden: boolean }): Promise<void> {
    this.deleted.delete(id);
    this.deletedAt.delete(id);
    const row = this.rows.find((candidate) => candidate.id === id);
    if (row && options.asHidden) row.status = "hidden";
  }

  async reorder(orderedIds: string[]): Promise<void> {
    orderedIds.forEach((id, index) => {
      const row = this.rows.find((candidate) => candidate.id === id);
      if (row) row.position = index + 1;
    });
  }

  async categories() {
    return this.categoryRows.map((category) => ({ ...category, awardCount: this.rows.filter((row) => row.categoryId === category.id && !this.deleted.has(row.id)).length }));
  }

  async findCategory(id: string): Promise<AwardCategory | null> {
    return this.categoryRows.find((category) => category.id === id) ?? null;
  }

  async saveCategory(id: string | null, input: { name: string; status: "published" | "hidden" }): Promise<AwardCategory> {
    const existing = id ? this.categoryRows.find((category) => category.id === id) : undefined;
    if (existing) return Object.assign(existing, input);
    const created = this.addCategory(input.name);
    created.status = input.status;
    return created;
  }

  async deleteCategory(id: string): Promise<void> {
    const index = this.categoryRows.findIndex((category) => category.id === id);
    if (index >= 0) this.categoryRows.splice(index, 1);
  }

  async countAwardsOfCategory(id: string): Promise<{ total: number; trashed: number }> {
    const ofCategory = this.rows.filter((row) => row.categoryId === id);
    return { total: ofCategory.length, trashed: ofCategory.filter((row) => this.deleted.has(row.id)).length };
  }
}
