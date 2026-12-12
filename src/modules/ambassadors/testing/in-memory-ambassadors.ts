import type { Ambassador, AmbassadorInput } from "../application/ambassador";
import type { AmbassadorRepository } from "../ports/ambassador-repository";

export class InMemoryAmbassadorRepository implements AmbassadorRepository {
  readonly rows: Ambassador[] = [];
  readonly deleted = new Set<string>();
  now = new Date("2026-12-12T10:00:00Z");
  private sequence = 0;

  async list(options: { search?: string } = {}): Promise<Ambassador[]> {
    const term = options.search?.toLowerCase();
    return this.rows.filter((row) => !this.deleted.has(row.id) && (!term || row.name.toLowerCase().includes(term))).sort((a, b) => a.position - b.position);
  }

  async findById(id: string): Promise<Ambassador | null> {
    return this.rows.find((row) => row.id === id && !this.deleted.has(row.id)) ?? null;
  }

  async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    return this.rows.some((row) => row.slug === slug && row.id !== exceptId);
  }

  async save(id: string | null, input: AmbassadorInput): Promise<Ambassador> {
    const existing = id ? this.rows.find((row) => row.id === id) : undefined;
    if (existing) return Object.assign(existing, input, { updatedAt: this.now });
    this.sequence += 1;
    const created: Ambassador = { ...input, id: `ambassador-${this.sequence}`, position: this.rows.length + 1, updatedAt: this.now };
    this.rows.push(created);
    return created;
  }

  async softDelete(id: string): Promise<void> {
    this.deleted.add(id);
  }

  async reorder(orderedIds: string[]): Promise<void> {
    orderedIds.forEach((id, index) => {
      const row = this.rows.find((candidate) => candidate.id === id);
      if (row) row.position = index + 1;
    });
  }
}
