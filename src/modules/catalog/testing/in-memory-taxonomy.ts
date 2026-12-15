import type { TaxonomyEntity } from "../application/taxonomy";
import type { LocatedItem, StoredCategory, TaxonomyRepository, Usage } from "../ports/taxonomy-repository";

type Row = { id: string; identifier: string; typeId?: string; parentId?: string | null; isPrimary?: boolean; name?: string; position: number; deleted: boolean; input?: object };

export class InMemoryTaxonomyRepository implements TaxonomyRepository {
  readonly rows = new Map<TaxonomyEntity, Row[]>();
  usages = new Map<string, Partial<Usage>>();
  private sequence = 0;

  private table(entity: TaxonomyEntity): Row[] {
    if (!this.rows.has(entity)) this.rows.set(entity, []);
    return this.rows.get(entity) as Row[];
  }

  private live(entity: TaxonomyEntity): Row[] {
    return this.table(entity).filter((row) => !row.deleted);
  }

  private upsert(entity: TaxonomyEntity, id: string | null, values: Omit<Row, "id" | "position" | "deleted">): string {
    const table = this.table(entity);
    const existing = id ? table.find((row) => row.id === id) : undefined;
    if (existing) {
      Object.assign(existing, values);
      return existing.id;
    }
    this.sequence += 1;
    const created = { ...values, id: `${entity}-${this.sequence}`, position: table.length + 1, deleted: false };
    table.push(created);
    return created.id;
  }

  async identifierTaken(entity: TaxonomyEntity, identifier: string, scope: { typeId?: string; exceptId?: string }) {
    return this.live(entity).some((row) => row.identifier === identifier && row.id !== scope.exceptId && (scope.typeId === undefined || row.typeId === scope.typeId));
  }

  async locations(entity: "categoryType" | "category" | "brand" | "series", id: string): Promise<LocatedItem[]> {
    if (entity === "categoryType") {
      const type = this.live("categoryType").find((row) => row.id === id);
      return this.live("category")
        .filter((row) => row.typeId === id && type)
        .map((row) => ({ id: row.id, location: { kind: "category" as const, typeSlug: type?.identifier ?? "", slug: row.identifier } }));
    }
    const row = this.live(entity).find((candidate) => candidate.id === id);
    if (!row) return [];
    if (entity === "category") {
      const type = this.live("categoryType").find((candidate) => candidate.id === row.typeId);
      return [{ id, location: { kind: "category", typeSlug: type?.identifier ?? "", slug: row.identifier } }];
    }
    return [{ id, location: { kind: entity, slug: row.identifier } }];
  }

  async findCategory(id: string): Promise<StoredCategory | null> {
    const row = this.live("category").find((candidate) => candidate.id === id);
    return row ? { id: row.id, typeId: row.typeId ?? "", parentId: row.parentId ?? null, name: row.name ?? "", slug: row.identifier } : null;
  }

  async findBrand(id: string) {
    const row = this.live("brand").find((candidate) => candidate.id === id);
    return row ? { id: row.id, isPrimary: Boolean(row.isPrimary), name: row.name ?? "" } : null;
  }

  async exists(entity: TaxonomyEntity, id: string) {
    return this.live(entity).some((row) => row.id === id);
  }

  async snapshot(entity: TaxonomyEntity, id: string) {
    const row = this.table(entity).find((candidate) => candidate.id === id);
    return row ? { ...(row.input ?? { slug: row.identifier, name: row.name }) } : null;
  }

  async usage(_entity: TaxonomyEntity, id: string) {
    return this.usages.get(id) ?? {};
  }

  async saveCategoryType(id: string | null, input: { slug: string; name: string }) {
    return this.upsert("categoryType", id, { identifier: input.slug, name: input.name, input: { ...input } });
  }

  async saveCategory(id: string | null, input: { slug: string; name: string; typeId: string; parentId: string | null }) {
    return this.upsert("category", id, { identifier: input.slug, name: input.name, typeId: input.typeId, parentId: input.parentId, input: { ...input } });
  }

  async saveBrand(id: string | null, input: { slug: string; name: string }) {
    return this.upsert("brand", id, { identifier: input.slug, name: input.name, input: { ...input } });
  }

  async saveSeries(id: string | null, input: { slug: string; name: string }) {
    return this.upsert("series", id, { identifier: input.slug, name: input.name, input: { ...input } });
  }

  async saveColor(id: string | null, input: { code: string; name: string }) {
    return this.upsert("color", id, { identifier: input.code, name: input.name, input: { ...input } });
  }

  async saveSizeChart(id: string | null, input: { slug: string; name: string; guide?: unknown }) {
    return this.upsert("sizeChart", id, { identifier: input.slug, name: input.name, input: { ...input } });
  }

  async saveAttribute(id: string | null, input: { key: string; label: string }) {
    return this.upsert("attribute", id, { identifier: input.key, name: input.label, input: { ...input } });
  }

  async delete(entity: TaxonomyEntity, id: string) {
    const row = this.table(entity).find((candidate) => candidate.id === id);
    if (row) row.deleted = true;
  }

  async reorder(entity: TaxonomyEntity, orderedIds: string[]) {
    for (const row of this.table(entity)) row.position = orderedIds.indexOf(row.id) + 1;
  }

  private readonly productLinks = new Map<string, string[]>();

  givenProducts(categoryId: string, productIds: string[]): void {
    this.productLinks.set(categoryId, [...productIds]);
    this.usages.set(categoryId, { ...this.usages.get(categoryId), productsOfCategory: productIds.length });
  }

  productsOf(categoryId: string): string[] {
    return [...(this.productLinks.get(categoryId) ?? [])].sort();
  }

  async reassignProducts(fromCategoryId: string, toCategoryId: string): Promise<string[]> {
    const moved = this.productsOf(fromCategoryId);
    this.givenProducts(toCategoryId, [...new Set([...this.productsOf(toCategoryId), ...moved])]);
    this.givenProducts(fromCategoryId, []);
    return moved;
  }

  givenPrimaryBrand(): string {
    const id = this.upsert("brand", null, { identifier: "ltdd", name: "Le Temps De Dieu" });
    const row = this.table("brand").find((candidate) => candidate.id === id);
    if (row) row.isPrimary = true;
    return id;
  }
}
