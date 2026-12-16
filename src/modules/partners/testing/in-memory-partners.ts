import type { Partner, PartnerCategory, PartnerCategoryInput, PartnerInput } from "../application/partner";
import type { TrashedRecord, TrashStore } from "@/shared/kernel/trash-bin";
import type { PartnerFilter, PartnerListItem, PartnerRepository } from "../ports/partner-repository";

export class InMemoryPartnerRepository implements PartnerRepository, TrashStore<Partner> {
  readonly partners: Partner[] = [];
  readonly deleted = new Set<string>();
  readonly categoryRows: PartnerCategory[] = [];
  now = new Date("2026-12-12T10:00:00Z");
  private sequence = 0;

  addCategory(slug: string, name: string): PartnerCategory {
    const category = { id: `category-${this.categoryRows.length + 1}`, slug, name, position: this.categoryRows.length };
    this.categoryRows.push(category);
    return category;
  }

  async list(filter: PartnerFilter): Promise<PartnerListItem[]> {
    const term = filter.search?.toLowerCase();
    return this.partners
      .filter((partner) => !this.deleted.has(partner.id) && (!filter.categoryId || partner.categoryId === filter.categoryId) && (!term || partner.name.toLowerCase().includes(term)))
      .sort((a, b) => a.position - b.position)
      .map((partner) => {
        const category = this.categoryRows.find((candidate) => candidate.id === partner.categoryId);
        return { ...partner, categoryName: category?.name ?? "", categorySlug: category?.slug ?? "" };
      });
  }

  async findById(id: string): Promise<Partner | null> {
    return this.partners.find((partner) => partner.id === id && !this.deleted.has(partner.id)) ?? null;
  }

  async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    return this.partners.some((partner) => partner.slug === slug && partner.id !== exceptId);
  }

  async save(id: string | null, input: PartnerInput): Promise<Partner> {
    const existing = id ? this.partners.find((partner) => partner.id === id) : undefined;
    if (existing) {
      Object.assign(existing, input, { updatedAt: this.now });
      return existing;
    }
    this.sequence += 1;
    const created: Partner = { ...input, id: `partner-${this.sequence}`, position: this.partners.length + 1, updatedAt: this.now };
    this.partners.push(created);
    return created;
  }

  async softDelete(id: string): Promise<void> {
    this.deleted.add(id);
    this.deletedAt.set(id, this.now);
  }

  readonly deletedAt = new Map<string, Date>();

  async listTrashed(): Promise<TrashedRecord<Partner>[]> {
    return this.partners.filter((partner) => this.deleted.has(partner.id)).map((partner) => ({ record: partner, deletedAt: this.deletedAt.get(partner.id) ?? this.now }));
  }

  async findTrashed(id: string): Promise<TrashedRecord<Partner> | null> {
    return (await this.listTrashed()).find((item) => item.record.id === id) ?? null;
  }

  async restore(id: string, _actorId: string, options: { asHidden: boolean }): Promise<void> {
    this.deleted.delete(id);
    this.deletedAt.delete(id);
    const partner = this.partners.find((candidate) => candidate.id === id);
    if (partner && options.asHidden) partner.status = "hidden";
  }

  async reorder(orderedIds: string[]): Promise<void> {
    orderedIds.forEach((id, index) => {
      const partner = this.partners.find((candidate) => candidate.id === id);
      if (partner) partner.position = index + 1;
    });
  }

  async categories() {
    return this.categoryRows.map((category) => ({ ...category, partnerCount: this.partners.filter((partner) => partner.categoryId === category.id && !this.deleted.has(partner.id)).length }));
  }

  async findCategory(id: string): Promise<PartnerCategory | null> {
    return this.categoryRows.find((category) => category.id === id) ?? null;
  }

  async categorySlugTaken(slug: string, exceptId?: string): Promise<boolean> {
    return this.categoryRows.some((category) => category.slug === slug && category.id !== exceptId);
  }

  async saveCategory(id: string | null, input: PartnerCategoryInput): Promise<PartnerCategory> {
    const existing = id ? this.categoryRows.find((category) => category.id === id) : undefined;
    if (existing) return Object.assign(existing, input);
    return this.addCategory(input.slug, input.name);
  }

  async deleteCategory(id: string): Promise<void> {
    const index = this.categoryRows.findIndex((category) => category.id === id);
    if (index >= 0) this.categoryRows.splice(index, 1);
  }

  async countPartnersOfCategory(id: string): Promise<{ total: number; trashed: number }> {
    const ofCategory = this.partners.filter((partner) => partner.categoryId === id);
    return { total: ofCategory.length, trashed: ofCategory.filter((partner) => this.deleted.has(partner.id)).length };
  }
}
