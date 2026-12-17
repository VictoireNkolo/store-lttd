import type { Ambassador, AmbassadorInput } from "../application/ambassador";
import type { TrashedRecord, TrashStore } from "@/shared/kernel/trash-bin";
import type { AmbassadorRepository } from "../ports/ambassador-repository";

export class InMemoryAmbassadorRepository implements AmbassadorRepository, TrashStore<Ambassador> {
  readonly rows: Ambassador[] = [];
  readonly deleted = new Set<string>();
  now = new Date("2026-12-12T10:00:00Z");
  private sequence = 0;

  async list(options: { search?: string } = {}): Promise<Ambassador[]> {
    const term = options.search?.toLowerCase();
    return this.rows.filter((row) => !this.deleted.has(row.id) && (!term || row.name.toLowerCase().includes(term))).sort((a, b) => a.position - b.position);
  }

  async consentDocuments() {
    return this.rows.flatMap((row) => (row.consentDocumentId ? [{ ambassadorId: row.id, name: row.name, documentId: row.consentDocumentId, inTrash: this.deleted.has(row.id) }] : []));
  }

  async findById(id: string): Promise<Ambassador | null> {
    return this.rows.find((row) => row.id === id && !this.deleted.has(row.id)) ?? null;
  }

  async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    return this.rows.some((row) => row.slug === slug && row.id !== exceptId);
  }

  async save(id: string | null, input: AmbassadorInput): Promise<Ambassador> {
    const index = id ? this.rows.findIndex((row) => row.id === id) : -1;
    const existing = this.rows[index];
    if (existing) {
      const updated: Ambassador = { ...existing, ...input, updatedAt: this.now };
      this.rows[index] = updated;
      return updated;
    }
    this.sequence += 1;
    const created: Ambassador = { ...input, id: `ambassador-${this.sequence}`, position: this.rows.length + 1, updatedAt: this.now };
    this.rows.push(created);
    return created;
  }

  async softDelete(id: string): Promise<void> {
    this.deleted.add(id);
    this.deletedAt.set(id, this.now);
  }

  readonly deletedAt = new Map<string, Date>();

  async listTrashed(): Promise<TrashedRecord<Ambassador>[]> {
    return this.rows.filter((row) => this.deleted.has(row.id)).map((row) => ({ record: row, deletedAt: this.deletedAt.get(row.id) ?? this.now }));
  }

  async findTrashed(id: string): Promise<TrashedRecord<Ambassador> | null> {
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
}
