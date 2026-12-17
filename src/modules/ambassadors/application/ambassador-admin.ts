import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { ProductDirectory } from "@/modules/catalog/ports/product-directory";
import { hasSameMembers } from "@/shared/kernel/sorting";
import { runBulk, PUBLICATION_STATUS_OF, type BulkPublicationAction, type BulkResult } from "@/shared/kernel/bulk";
import { assertUsableMedia, MediaNotUsable, type MediaUsability } from "@/shared/kernel/media-references";
import { safeHref } from "@/shared/kernel/rich-text";
import type { AmbassadorRepository } from "../ports/ambassador-repository";
import { AMBASSADOR_BIO_MAX, type Ambassador, type AmbassadorInput, type AmbassadorStatus } from "./ambassador";
import { AmbassadorInvalid, AmbassadorNotFound, AmbassadorSlugTaken, ConsentDocumentNotPdf, MissingConsent } from "./ambassador-errors";

type Actor = { userId: string };
type Dependencies = { ambassadors: AmbassadorRepository; products: Pick<ProductDirectory, "byIds">; auditLog: AuditLog; media: MediaUsability };

const AUDIT_MODULE = "ambassadors";
const SLUG_FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const VIDEO_HOSTS = /^https:\/\/((www|m)\.)?(youtube\.com|youtu\.be|tiktok\.com|facebook\.com|fb\.watch|instagram\.com)(\/|$)/i;

// Removing the signed document of a published ambassador withdraws the consent (decision of 17 Dec 2026): the profile
// is hidden instead of the save being refused.
function isConsentWithdrawal(before: Ambassador | null, raw: AmbassadorInput): boolean {
  return before?.status === "published" && before.consentDocumentId !== null && raw.consentDocumentId === null && raw.status === "published";
}

function consentSnapshot(ambassador: Ambassador) {
  return { name: ambassador.name, status: ambassador.status, consentDate: ambassador.consentDate?.toISOString() ?? null, hasConsentDocument: ambassador.consentDocumentId !== null };
}

export class AmbassadorAdmin {
  constructor(private readonly deps: Dependencies) {}

  private async assertConsentDocument(documentId: string | null): Promise<void> {
    try {
      await assertUsableMedia(this.deps.media, [documentId], { altOptional: true, kinds: ["pdf"], visibility: "private" });
    } catch (error) {
      if (error instanceof MediaNotUsable && (error.reason === "wrongKind" || error.reason === "wrongVisibility")) throw new ConsentDocumentNotPdf();
      throw error;
    }
  }

  async save(actor: Actor, id: string | null, raw: AmbassadorInput): Promise<Ambassador> {
    const before = id ? await this.deps.ambassadors.findById(id) : null;
    if (id && !before) throw new AmbassadorNotFound();
    const withdrawn = isConsentWithdrawal(before, raw);
    const input = await this.validated(withdrawn ? { ...raw, status: "hidden" } : raw, id, before);

    const saved = await this.deps.ambassadors.save(id, input, actor.userId);
    await this.deps.auditLog.record({
      userId: actor.userId,
      action: withdrawn ? "ambassador.consentWithdrawn" : id ? "ambassador.updated" : "ambassador.created",
      module: AUDIT_MODULE,
      entityType: "ambassador",
      entityId: saved.id,
      // The journal records that a document exists, never the document itself (private).
      before: before ? consentSnapshot(before) : undefined,
      after: { slug: saved.slug, ...consentSnapshot(saved) },
    });
    return saved;
  }

  // Changes the status only: publishing goes through the same checks as a saved form, consent included (no agreement,
  // no publication), with the same journal entry.
  async setStatus(actor: Actor, id: string, status: AmbassadorStatus): Promise<void> {
    const ambassador = await this.deps.ambassadors.findById(id);
    if (!ambassador) throw new AmbassadorNotFound();
    if (ambassador.status === status) return;
    const { id: _id, position: _position, updatedAt: _updatedAt, ...input } = ambassador;
    await this.save(actor, id, { ...input, status });
  }

  // Publish, hide or delete several ambassadors at once (BO-03.2): each one goes through the rules of a single action,
  // and the result tells which ones were refused (without consent, for example).
  bulk(actor: Actor, action: BulkPublicationAction, ids: readonly string[]): Promise<BulkResult> {
    return runBulk(
      ids,
      async (id) => this.deps.ambassadors.findById(id),
      (id) => (action === "delete" ? this.remove(actor, id) : this.setStatus(actor, id, PUBLICATION_STATUS_OF[action])),
    );
  }

  async remove(actor: Actor, id: string): Promise<void> {
    const ambassador = await this.deps.ambassadors.findById(id);
    if (!ambassador) throw new AmbassadorNotFound();
    await this.deps.ambassadors.softDelete(id, actor.userId);
    await this.deps.auditLog.record({ userId: actor.userId, action: "ambassador.deleted", module: AUDIT_MODULE, entityType: "ambassador", entityId: id, before: { name: ambassador.name, slug: ambassador.slug } });
  }

  // The order of the page, from first to last (drag and drop and the keyboard alternative).
  async reorder(actor: Actor, orderedIds: string[]): Promise<void> {
    if (!hasSameMembers((await this.deps.ambassadors.list()).map((ambassador) => ambassador.id), orderedIds)) throw new AmbassadorInvalid("order");
    await this.deps.ambassadors.reorder(orderedIds);
    await this.deps.auditLog.record({ userId: actor.userId, action: "ambassador.reordered", module: AUDIT_MODULE, entityType: "ambassador", after: { order: orderedIds } });
  }

  private async validated(raw: AmbassadorInput, id: string | null, before: Ambassador | null): Promise<AmbassadorInput> {
    const name = raw.name.trim();
    if (!name) throw new AmbassadorInvalid("name");
    if (!SLUG_FORMAT.test(raw.slug) || raw.slug.length > 80) throw new AmbassadorInvalid("slug");
    if (!raw.portraitId) throw new AmbassadorInvalid("portrait");
    if (raw.bio.length > AMBASSADOR_BIO_MAX) throw new AmbassadorInvalid("bio");
    if (raw.otherLinks.some((link) => !/^https?:\/\//i.test(link) || safeHref(link) === null)) throw new AmbassadorInvalid("links");
    if (raw.videos.some((video) => !VIDEO_HOSTS.test(video.url))) throw new AmbassadorInvalid("videos");

    // No consent, no publication (commun/07): both the date and the document are needed.
    if (raw.status === "published") {
      const missing: ("date" | "document")[] = [];
      if (!raw.consentDate) missing.push("date");
      if (!raw.consentDocumentId) missing.push("document");
      if (missing.length > 0) throw new MissingConsent(missing);
    }

    if (await this.deps.ambassadors.slugTaken(raw.slug, id ?? undefined)) throw new AmbassadorSlugTaken(raw.slug);
    const productIds = [...new Set(raw.productIds)];
    if ((await this.deps.products.byIds(productIds)).length !== productIds.length) throw new AmbassadorInvalid("products");
    // Portrait, look photos and share image are photos, never a PDF or an SVG (BO-07 §5).
    await assertUsableMedia(this.deps.media, [raw.portraitId, raw.seoImageId, ...raw.galleryIds], { kinds: ["image"] });
    // The agreement is the PDF signed by the ambassador, in the private folder (decision of 16 Dec 2026); it needs no
    // alternative text. A document saved earlier and left unchanged is not checked again: it is reported to be regularized.
    if (raw.consentDocumentId !== (before?.consentDocumentId ?? null)) await this.assertConsentDocument(raw.consentDocumentId);

    return {
      ...raw,
      name,
      nickname: raw.nickname.trim(),
      profile: raw.profile.trim(),
      bio: raw.bio.trim(),
      productIds,
      galleryIds: [...new Set(raw.galleryIds)],
    };
  }
}
