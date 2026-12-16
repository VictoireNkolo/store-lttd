import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { hasSameMembers } from "@/shared/kernel/sorting";
import { runBulk, PUBLICATION_STATUS_OF, type BulkPublicationAction, type BulkResult } from "@/shared/kernel/bulk";
import { assertUsableMedia, type MediaUsability } from "@/shared/kernel/media-references";
import { safeHref } from "@/shared/kernel/rich-text";
import type { PartnerRepository } from "../ports/partner-repository";
import { PARTNER_DESCRIPTION_MAX, type Partner, type PartnerStatus, type PartnerCategory, type PartnerCategoryInput, type PartnerInput } from "./partner";
import { PartnerCategoryInUse, PartnerInvalid, PartnerNotFound, PartnerSlugTaken } from "./partner-errors";

type Actor = { userId: string };
type Dependencies = { partners: PartnerRepository; auditLog: AuditLog; media: MediaUsability };

const AUDIT_MODULE = "partners";
const SLUG_FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export class PartnerAdmin {
  constructor(private readonly deps: Dependencies) {}

  async save(actor: Actor, id: string | null, raw: PartnerInput): Promise<Partner> {
    const input = await this.validated(raw, id);
    const before = id ? await this.deps.partners.findById(id) : null;
    if (id && !before) throw new PartnerNotFound();

    const saved = await this.deps.partners.save(id, input, actor.userId);
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: id ? "partner.updated" : "partner.created",
      module: AUDIT_MODULE,
      entityType: "partner",
      entityId: saved.id,
      before: before ? { name: before.name, status: before.status } : undefined,
      after: { name: saved.name, slug: saved.slug, status: saved.status, showOnHome: saved.showOnHome, showOnPage: saved.showOnPage },
    });
    return saved;
  }

  // Changes the status only: the partner goes through the same checks and the same journal entry as a saved form.
  async setStatus(actor: Actor, id: string, status: PartnerStatus): Promise<void> {
    const partner = await this.deps.partners.findById(id);
    if (!partner) throw new PartnerNotFound();
    if (partner.status === status) return;
    const { id: _id, position: _position, updatedAt: _updatedAt, ...input } = partner;
    await this.save(actor, id, { ...input, status });
  }

  // Publish, hide or delete several partners at once (BO-03.2): each one goes through the rules of a single action,
  // and the result tells which ones were refused.
  bulk(actor: Actor, action: BulkPublicationAction, ids: readonly string[]): Promise<BulkResult> {
    return runBulk(
      ids,
      async (id) => this.deps.partners.findById(id),
      (id) => (action === "delete" ? this.remove(actor, id) : this.setStatus(actor, id, PUBLICATION_STATUS_OF[action])),
    );
  }

  async remove(actor: Actor, id: string): Promise<void> {
    const partner = await this.deps.partners.findById(id);
    if (!partner) throw new PartnerNotFound();
    await this.deps.partners.softDelete(id, actor.userId);
    await this.deps.auditLog.record({ userId: actor.userId, action: "partner.deleted", module: AUDIT_MODULE, entityType: "partner", entityId: id, before: { name: partner.name, slug: partner.slug } });
  }

  // The order of the page and of the scrolling block (BO-06 §4).
  async reorder(actor: Actor, orderedIds: string[]): Promise<void> {
    if (!hasSameMembers((await this.deps.partners.list({})).map((partner) => partner.id), orderedIds)) throw new PartnerInvalid("order");
    await this.deps.partners.reorder(orderedIds);
    await this.deps.auditLog.record({ userId: actor.userId, action: "partner.reordered", module: AUDIT_MODULE, entityType: "partner", after: { order: orderedIds } });
  }

  // Moves a partner one step in the order of the page (arrows next to drag and drop, keyboard friendly).
  async move(actor: Actor, id: string, direction: "up" | "down"): Promise<void> {
    const ids = (await this.deps.partners.list({})).map((partner) => partner.id);
    const index = ids.indexOf(id);
    if (index < 0) throw new PartnerNotFound();
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target] as string, ids[index] as string];
    await this.reorder(actor, ids);
  }

  async saveCategory(actor: Actor, id: string | null, input: PartnerCategoryInput): Promise<PartnerCategory> {
    const name = input.name.trim();
    if (!name) throw new PartnerInvalid("name");
    if (!SLUG_FORMAT.test(input.slug)) throw new PartnerInvalid("slug");
    if (await this.deps.partners.categorySlugTaken(input.slug, id ?? undefined)) throw new PartnerSlugTaken(input.slug);
    const saved = await this.deps.partners.saveCategory(id, { slug: input.slug, name });
    await this.deps.auditLog.record({ userId: actor.userId, action: id ? "partner_category.updated" : "partner_category.created", module: AUDIT_MODULE, entityType: "partnerCategory", entityId: saved.id, after: { ...input, name } });
    return saved;
  }

  async removeCategory(actor: Actor, id: string): Promise<void> {
    const category = await this.deps.partners.findCategory(id);
    if (!category) throw new PartnerNotFound();
    const used = await this.deps.partners.countPartnersOfCategory(id);
    if (used.total > 0) throw new PartnerCategoryInUse(used.total, used.trashed);
    await this.deps.partners.deleteCategory(id);
    await this.deps.auditLog.record({ userId: actor.userId, action: "partner_category.deleted", module: AUDIT_MODULE, entityType: "partnerCategory", entityId: id, before: { name: category.name } });
  }

  private async validated(raw: PartnerInput, id: string | null): Promise<PartnerInput> {
    const name = raw.name.trim();
    if (!name) throw new PartnerInvalid("name");
    if (!SLUG_FORMAT.test(raw.slug) || raw.slug.length > 80) throw new PartnerInvalid("slug");
    if (raw.description.length > PARTNER_DESCRIPTION_MAX) throw new PartnerInvalid("description");
    const link = raw.link?.trim() || null;
    if (link && !/^https?:\/\//i.test(link)) throw new PartnerInvalid("link");
    if (link && safeHref(link) === null) throw new PartnerInvalid("link");
    if (raw.startsAt && raw.endsAt && raw.endsAt <= raw.startsAt) throw new PartnerInvalid("dates");
    if (!(await this.deps.partners.findCategory(raw.categoryId))) throw new PartnerInvalid("category");
    if (await this.deps.partners.slugTaken(raw.slug, id ?? undefined)) throw new PartnerSlugTaken(raw.slug);
    // A logo is a raster image or a sanitized SVG, never a PDF (BO-07 §5).
    await assertUsableMedia(this.deps.media, [raw.logoDarkId, raw.logoLightId], { kinds: ["image", "svg"] });
    return { ...raw, name, acronym: raw.acronym.trim(), role: raw.role.trim(), description: raw.description.trim(), link };
  }
}
