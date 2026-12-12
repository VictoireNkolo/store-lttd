import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { PermissionKeyForAudit } from "./taxonomy-audit";
import type { TaxonomyRepository } from "../ports/taxonomy-repository";
import { CatalogItemNotFound, DeletionBlocked, SlugAlreadyTaken, type InUseReason } from "./catalog-errors";
import { assertValidParent } from "./category-rules";
import type { AttributeInput, BrandInput, CategoryInput, CategoryTypeInput, ColorInput, SeriesInput, SizeChartInput, TaxonomyEntity } from "./taxonomy";
import { AUDIT_MODULE } from "./taxonomy-audit";

type Dependencies = { taxonomy: TaxonomyRepository; auditLog: AuditLog };
type Actor = { userId: string };

// Dependencies that block a deletion (BO-05.7), in the order they are reported.
const BLOCKERS: Record<TaxonomyEntity, { key: keyof Awaited<ReturnType<TaxonomyRepository["usage"]>>; reason: InUseReason }[]> = {
  categoryType: [{ key: "categoriesOfType", reason: "typeHasCategories" }],
  category: [
    { key: "childrenOfCategory", reason: "categoryHasChildren" },
    { key: "productsOfCategory", reason: "categoryHasProducts" },
  ],
  brand: [
    { key: "seriesOfBrand", reason: "brandHasSeries" },
    { key: "productsOfBrand", reason: "brandHasProducts" },
  ],
  series: [{ key: "productsOfSeries", reason: "seriesHasProducts" }],
  color: [{ key: "colorUsage", reason: "colorIsUsed" }],
  sizeChart: [{ key: "sizeChartUsage", reason: "sizeChartIsUsed" }],
  attribute: [],
};

export class TaxonomyAdmin {
  constructor(private readonly deps: Dependencies) {}

  async saveCategoryType(actor: Actor, id: string | null, input: CategoryTypeInput): Promise<string> {
    await this.assertUnique("categoryType", input.slug, { exceptId: id ?? undefined });
    return this.recorded(actor, "categoryType", id, input, () => this.deps.taxonomy.saveCategoryType(id, input, actor.userId));
  }

  async saveCategory(actor: Actor, id: string | null, input: CategoryInput): Promise<string> {
    if (id && !(await this.deps.taxonomy.findCategory(id))) throw new CatalogItemNotFound("Category");
    const parent = input.parentId ? await this.deps.taxonomy.findCategory(input.parentId) : null;
    if (input.parentId && !parent) throw new CatalogItemNotFound("Category");
    assertValidParent({ id, typeId: input.typeId, parentId: input.parentId }, parent);
    await this.assertUnique("category", input.slug, { typeId: input.typeId, exceptId: id ?? undefined });
    return this.recorded(actor, "category", id, input, () => this.deps.taxonomy.saveCategory(id, input, actor.userId));
  }

  async saveBrand(actor: Actor, id: string | null, input: BrandInput): Promise<string> {
    await this.assertUnique("brand", input.slug, { exceptId: id ?? undefined });
    return this.recorded(actor, "brand", id, input, () => this.deps.taxonomy.saveBrand(id, input, actor.userId));
  }

  async saveSeries(actor: Actor, id: string | null, input: SeriesInput): Promise<string> {
    if (!(await this.deps.taxonomy.exists("brand", input.brandId))) throw new CatalogItemNotFound("Brand");
    await this.assertUnique("series", input.slug, { exceptId: id ?? undefined });
    return this.recorded(actor, "series", id, input, () => this.deps.taxonomy.saveSeries(id, input, actor.userId));
  }

  async saveColor(actor: Actor, id: string | null, input: ColorInput): Promise<string> {
    await this.assertUnique("color", input.code, { exceptId: id ?? undefined });
    return this.recorded(actor, "color", id, input, () => this.deps.taxonomy.saveColor(id, input));
  }

  async saveSizeChart(actor: Actor, id: string | null, input: SizeChartInput): Promise<string> {
    await this.assertUnique("sizeChart", input.slug, { exceptId: id ?? undefined });
    return this.recorded(actor, "sizeChart", id, input, () => this.deps.taxonomy.saveSizeChart(id, input));
  }

  async saveAttribute(actor: Actor, id: string | null, input: AttributeInput): Promise<string> {
    await this.assertUnique("attribute", input.key, { exceptId: id ?? undefined });
    return this.recorded(actor, "attribute", id, input, () => this.deps.taxonomy.saveAttribute(id, input));
  }

  async delete(actor: Actor, entity: TaxonomyEntity, id: string): Promise<void> {
    const { taxonomy, auditLog } = this.deps;
    if (!(await taxonomy.exists(entity, id))) throw new CatalogItemNotFound(entity);
    if (entity === "brand" && (await taxonomy.findBrand(id))?.isPrimary) throw new DeletionBlocked("brandIsPrimary", 1);

    const usage = await taxonomy.usage(entity, id);
    for (const blocker of BLOCKERS[entity]) {
      const count = usage[blocker.key] ?? 0;
      if (count > 0) throw new DeletionBlocked(blocker.reason, count);
    }

    await taxonomy.delete(entity, id, actor.userId);
    await auditLog.record({ userId: actor.userId, action: `${entity}.deleted`, module: AUDIT_MODULE[entity], entityType: entity, entityId: id });
  }

  async reorder(actor: Actor, entity: TaxonomyEntity, orderedIds: string[]): Promise<void> {
    await this.deps.taxonomy.reorder(entity, orderedIds);
    await this.deps.auditLog.record({ userId: actor.userId, action: `${entity}.reordered`, module: AUDIT_MODULE[entity], entityType: entity, after: { order: orderedIds } });
  }

  private async assertUnique(entity: TaxonomyEntity, identifier: string, scope: { typeId?: string; exceptId?: string }): Promise<void> {
    if (await this.deps.taxonomy.identifierTaken(entity, identifier, scope)) throw new SlugAlreadyTaken(identifier);
  }

  private async recorded(actor: Actor, entity: TaxonomyEntity, id: string | null, input: object, save: () => Promise<string>): Promise<string> {
    const savedId = await save();
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: `${entity}.${id ? "updated" : "created"}`,
      module: AUDIT_MODULE[entity] satisfies PermissionKeyForAudit,
      entityType: entity,
      entityId: savedId,
      after: { ...input },
    });
    return savedId;
  }
}
