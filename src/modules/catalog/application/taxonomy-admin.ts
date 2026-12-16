import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { PublicLocation, SlugRedirects } from "@/modules/seo/ports/slug-redirects";
import { assertUsableMedia, type MediaUsability, type ReferencedMediaKind } from "@/shared/kernel/media-references";
import type { PermissionKeyForAudit } from "./taxonomy-audit";
import type { TaxonomyRepository } from "../ports/taxonomy-repository";
import { CatalogItemNotFound, DeletionBlocked, InvalidReassignment, SlugAlreadyTaken, type InUseReason } from "./catalog-errors";
import { assertValidParent } from "./category-rules";
import { normalizeGuideText, normalizeSizeGuide } from "./size-guide";
import type { AttributeInput, BrandInput, CategoryInput, CategoryTypeInput, ColorInput, SeriesInput, SizeChartFormInput, TaxonomyEntity } from "./taxonomy";
import { AUDIT_MODULE } from "./taxonomy-audit";

type Dependencies = { taxonomy: TaxonomyRepository; auditLog: AuditLog; slugRedirects: SlugRedirects; media: MediaUsability };
type Actor = { userId: string };

// Photos (tile, banner, visual, share image) are raster images; a logo may also be an SVG file (BO-07 §5).
const PHOTO: readonly ReferencedMediaKind[] = ["image"];
const LOGO: readonly ReferencedMediaKind[] = ["image", "svg"];

function sameLocation(left: PublicLocation, right: PublicLocation): boolean {
  const typeSlug = (location: PublicLocation) => (location.kind === "category" ? location.typeSlug : null);
  return left.slug === right.slug && typeSlug(left) === typeSlug(right);
}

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
    return this.recorded(actor, "categoryType", id, input, () => this.savedWithRedirects("categoryType", id, () => this.deps.taxonomy.saveCategoryType(id, input, actor.userId)));
  }

  async saveCategory(actor: Actor, id: string | null, input: CategoryInput): Promise<string> {
    if (id && !(await this.deps.taxonomy.findCategory(id))) throw new CatalogItemNotFound("Category");
    const parent = input.parentId ? await this.deps.taxonomy.findCategory(input.parentId) : null;
    if (input.parentId && !parent) throw new CatalogItemNotFound("Category");
    assertValidParent({ id, typeId: input.typeId, parentId: input.parentId }, parent);
    await assertUsableMedia(this.deps.media, [input.imageId, input.bannerId, input.seoImageId], { kinds: PHOTO });
    await this.assertUnique("category", input.slug, { typeId: input.typeId, exceptId: id ?? undefined });
    return this.recorded(actor, "category", id, input, () => this.savedWithRedirects("category", id, () => this.deps.taxonomy.saveCategory(id, input, actor.userId)));
  }

  async saveBrand(actor: Actor, id: string | null, input: BrandInput): Promise<string> {
    await assertUsableMedia(this.deps.media, [input.logoLightId, input.logoDarkId], { kinds: LOGO });
    await assertUsableMedia(this.deps.media, [input.bannerId, input.seoImageId], { kinds: PHOTO });
    await this.assertUnique("brand", input.slug, { exceptId: id ?? undefined });
    return this.recorded(actor, "brand", id, input, () => this.savedWithRedirects("brand", id, () => this.deps.taxonomy.saveBrand(id, input, actor.userId)));
  }

  async saveSeries(actor: Actor, id: string | null, input: SeriesInput): Promise<string> {
    if (!(await this.deps.taxonomy.exists("brand", input.brandId))) throw new CatalogItemNotFound("Brand");
    await assertUsableMedia(this.deps.media, [input.visualId, input.seoImageId], { kinds: PHOTO });
    await this.assertUnique("series", input.slug, { exceptId: id ?? undefined });
    return this.recorded(actor, "series", id, input, () => this.savedWithRedirects("series", id, () => this.deps.taxonomy.saveSeries(id, input, actor.userId)));
  }

  async saveColor(actor: Actor, id: string | null, input: ColorInput): Promise<string> {
    await this.assertUnique("color", input.code, { exceptId: id ?? undefined });
    return this.recorded(actor, "color", id, input, () => this.deps.taxonomy.saveColor(id, input));
  }

  async saveSizeChart(actor: Actor, id: string | null, input: SizeChartFormInput): Promise<string> {
    const chart = { ...input, guide: normalizeSizeGuide(input.guide), guideText: normalizeGuideText(input.guideText) };
    await this.assertUnique("sizeChart", chart.slug, { exceptId: id ?? undefined });
    return this.recorded(actor, "sizeChart", id, chart, () => this.deps.taxonomy.saveSizeChart(id, chart));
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

  // The deletion dialog of a category may move its products to another category of the same type first (BO-05 §2).
  async deleteCategory(actor: Actor, id: string, reassignTo: string | null): Promise<{ reassigned: number }> {
    const { taxonomy, auditLog } = this.deps;
    const category = await taxonomy.findCategory(id);
    if (!category) throw new CatalogItemNotFound("Category");
    let moved: string[] = [];
    if (reassignTo) {
      const target = await taxonomy.findCategory(reassignTo);
      if (!target) throw new CatalogItemNotFound("Category");
      if (target.id === id || target.typeId !== category.typeId || target.parentId === id) throw new InvalidReassignment();
      moved = await taxonomy.reassignProducts(id, target.id);
      await auditLog.record({
        userId: actor.userId,
        action: "category.products_reassigned",
        module: AUDIT_MODULE.category,
        entityType: "category",
        entityId: id,
        before: { categoryId: id, productIds: moved },
        after: { categoryId: target.id, productIds: moved },
      });
    }
    await this.delete(actor, "category", id);
    return { reassigned: moved.length };
  }

  async reorder(actor: Actor, entity: TaxonomyEntity, orderedIds: string[]): Promise<void> {
    await this.deps.taxonomy.reorder(entity, orderedIds);
    await this.deps.auditLog.record({ userId: actor.userId, action: `${entity}.reordered`, module: AUDIT_MODULE[entity], entityType: entity, after: { order: orderedIds } });
  }

  // A renamed slug keeps its old address working; a new one frees its address from older redirects (BO-07.7).
  private async savedWithRedirects(entity: "categoryType" | "category" | "brand" | "series", id: string | null, save: () => Promise<string>): Promise<string> {
    const { taxonomy, slugRedirects } = this.deps;
    const before = id ? await taxonomy.locations(entity, id) : [];
    const savedId = await save();
    for (const current of await taxonomy.locations(entity, savedId)) {
      const previous = before.find((item) => item.id === current.id);
      if (!previous) await slugRedirects.slugChanged(null, current.location);
      else if (!sameLocation(previous.location, current.location)) await slugRedirects.slugChanged(previous.location, current.location);
    }
    return savedId;
  }

  private async assertUnique(entity: TaxonomyEntity, identifier: string, scope: { typeId?: string; exceptId?: string }): Promise<void> {
    if (await this.deps.taxonomy.identifierTaken(entity, identifier, scope)) throw new SlugAlreadyTaken(identifier);
  }

  private async recorded(actor: Actor, entity: TaxonomyEntity, id: string | null, input: object, save: () => Promise<string>): Promise<string> {
    const before = id ? await this.deps.taxonomy.snapshot(entity, id) : null;
    const savedId = await save();
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: `${entity}.${id ? "updated" : "created"}`,
      module: AUDIT_MODULE[entity] satisfies PermissionKeyForAudit,
      entityType: entity,
      entityId: savedId,
      before: before ?? undefined,
      after: { ...input },
    });
    return savedId;
  }
}
