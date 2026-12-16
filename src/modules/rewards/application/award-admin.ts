import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { ProductDirectory } from "@/modules/catalog/ports/product-directory";
import { assertUsableMedia, type MediaUsability } from "@/shared/kernel/media-references";
import { safeHref, sanitizeRichDoc } from "@/shared/kernel/rich-text";
import type { AwardRepository } from "../ports/award-repository";
import { missingFields, type Award, type AwardCategory, type AwardInput } from "./award";
import { AwardCategoryInUse, AwardCategoryInvalid, AwardIncomplete, AwardInvalid, AwardNotFound, AwardSlugTaken } from "./award-errors";

type Actor = { userId: string };
type Dependencies = { awards: AwardRepository; products: Pick<ProductDirectory, "byIds">; auditLog: AuditLog; media: MediaUsability };

const AUDIT_MODULE = "rewards";
const SLUG_FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export class AwardAdmin {
  constructor(private readonly deps: Dependencies) {}

  async save(actor: Actor, id: string | null, raw: AwardInput): Promise<Award> {
    const input = await this.validated(raw, id);
    const before = id ? await this.deps.awards.findById(id) : null;
    if (id && !before) throw new AwardNotFound();

    const saved = await this.deps.awards.save(id, input, actor.userId);
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: id ? "award.updated" : "award.created",
      module: AUDIT_MODULE,
      entityType: "award",
      entityId: saved.id,
      before: before ? { name: before.name, status: before.status } : undefined,
      after: { name: saved.name, slug: saved.slug, year: saved.year, status: saved.status, showOnHome: saved.showOnHome },
    });
    return saved;
  }

  async remove(actor: Actor, id: string): Promise<void> {
    const award = await this.deps.awards.findById(id);
    if (!award) throw new AwardNotFound();
    await this.deps.awards.softDelete(id, actor.userId);
    await this.deps.auditLog.record({ userId: actor.userId, action: "award.deleted", module: AUDIT_MODULE, entityType: "award", entityId: id, before: { name: award.name, slug: award.slug } });
  }

  async move(actor: Actor, id: string, direction: "up" | "down"): Promise<void> {
    const ids = (await this.deps.awards.list()).map((award) => award.id);
    const index = ids.indexOf(id);
    if (index < 0) throw new AwardNotFound();
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target] as string, ids[index] as string];
    await this.deps.awards.reorder(ids);
    await this.deps.auditLog.record({ userId: actor.userId, action: "award.reordered", module: AUDIT_MODULE, entityType: "award", after: { order: ids } });
  }

  async saveCategory(actor: Actor, id: string | null, input: { name: string; status: "published" | "hidden" }): Promise<AwardCategory> {
    const name = input.name.trim();
    if (!name) throw new AwardCategoryInvalid();
    if (id && !(await this.deps.awards.findCategory(id))) throw new AwardNotFound();
    const saved = await this.deps.awards.saveCategory(id, { name, status: input.status });
    await this.deps.auditLog.record({ userId: actor.userId, action: id ? "award_category.updated" : "award_category.created", module: AUDIT_MODULE, entityType: "awardCategory", entityId: saved.id, after: { name, status: input.status } });
    return saved;
  }

  async removeCategory(actor: Actor, id: string): Promise<void> {
    const category = await this.deps.awards.findCategory(id);
    if (!category) throw new AwardNotFound();
    const used = await this.deps.awards.countAwardsOfCategory(id);
    if (used.total > 0) throw new AwardCategoryInUse(used.total, used.trashed);
    await this.deps.awards.deleteCategory(id);
    await this.deps.auditLog.record({ userId: actor.userId, action: "award_category.deleted", module: AUDIT_MODULE, entityType: "awardCategory", entityId: id, before: { name: category.name } });
  }

  private async validated(raw: AwardInput, id: string | null): Promise<AwardInput> {
    // Mandatory fields first: the form refuses to save while one is missing (BO-06.7).
    const missing = missingFields(raw);
    if (missing.length > 0) throw new AwardIncomplete(missing);

    if (!SLUG_FORMAT.test(raw.slug) || raw.slug.length > 80) throw new AwardInvalid("slug");
    if (!Number.isInteger(raw.year) || raw.year < 1900 || raw.year > 2100) throw new AwardInvalid("year");
    if (raw.month !== null && (!Number.isInteger(raw.month) || raw.month < 1 || raw.month > 12)) throw new AwardInvalid("month");
    const link = raw.externalLink?.trim() || null;
    if (link && (!/^https?:\/\//i.test(link) || safeHref(link) === null)) throw new AwardInvalid("link");
    const category = raw.categoryId ? await this.deps.awards.findCategory(raw.categoryId) : null;
    if (!category) throw new AwardInvalid("category");
    const productIds = [...new Set(raw.productIds)];
    if ((await this.deps.products.byIds(productIds)).length !== productIds.length) throw new AwardInvalid("products");
    if (await this.deps.awards.slugTaken(raw.slug, id ?? undefined)) throw new AwardSlugTaken(raw.slug);

    // Every image needs its alternative text; the certificate may be a PDF, which has none.
    const ceremonyPhotoIds = [...new Set(raw.ceremonyPhotoIds)];
    // Every picture of an award is a photo; only the certificate may be a PDF (BO-07 §5).
    await assertUsableMedia(this.deps.media, [raw.photoId, raw.trophyPhotoId, raw.seoImageId, ...ceremonyPhotoIds], { kinds: ["image"] });
    await assertUsableMedia(this.deps.media, [raw.certificateId], { altOptional: true });

    return {
      ...raw,
      name: raw.name.trim(),
      event: raw.event.trim(),
      organizer: raw.organizer.trim(),
      location: raw.location.trim(),
      presentation: sanitizeRichDoc(raw.presentation),
      externalLink: link,
      productIds,
      ceremonyPhotoIds,
    };
  }
}
