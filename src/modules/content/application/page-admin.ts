import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { SlugRedirects } from "@/modules/seo/ports/slug-redirects";
import { runBulk, type BulkResult } from "@/shared/kernel/bulk";
import type { Clock } from "@/shared/kernel/clock";
import { assertUsableMedia, type MediaUsability, type ReferencedMediaKind } from "@/shared/kernel/media-references";
import { slugify } from "@/shared/kernel/slug";
import type { PageRepository } from "../ports/page-repository";
import { ContactSubjectRequired, PageNotFound, PageProtected, PageSlugUnavailable, PageTitleRequired, PageVersionNotFound } from "./page-errors";
import { blocksSchema, mediaIdsOfBlocks, mediaIdsOfContent } from "./page-blocks";
import {
  EMPTY_CONTENT,
  RESERVED_SLUGS,
  contactSettingsSchema,
  hasBlocks,
  isProtected,
  missingProtectedSubjects,
  moduleOptionsSchema,
  type Page,
  type PageContent,
} from "./page";

// Block images, banner and share image are photos, never a PDF or an SVG (BO-07 §5).
const PAGE_IMAGE: readonly ReferencedMediaKind[] = ["image"];

type Actor = { userId: string };
type Dependencies = { pages: PageRepository; auditLog: AuditLog; clock: Clock; media: MediaUsability; slugRedirects: SlugRedirects };

export type SavePageInput = {
  title: string;
  slug?: string;
  lead: string;
  // Raw blocks from the editor: validated and sanitized here, never trusted.
  blocks: unknown;
  bannerId: string | null;
  seoTitle: string;
  seoDescription: string;
  seoImageId: string | null;
};

const AUDIT_MODULE = "pages";

export const BULK_PAGE_ACTIONS = ["publish", "hide", "delete"] as const;
export type BulkPageAction = (typeof BULK_PAGE_ACTIONS)[number];
const SLUG_FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export class PageAdmin {
  constructor(private readonly deps: Dependencies) {}

  async create(actor: Actor, input: { title: string; slug: string }): Promise<string> {
    const title = input.title.trim();
    if (!title) throw new PageTitleRequired();
    await this.assertSlugAvailable(input.slug);
    const page = await this.deps.pages.create(
      { slug: input.slug, kind: "institutional", status: "draft", draft: { ...EMPTY_CONTENT, title }, published: null, publishedAt: null, settings: {}, position: 0 },
      actor.userId,
    );
    await this.deps.slugRedirects.slugChanged(null, { kind: "page", slug: page.slug });
    await this.record(actor, "page.created", page, { title, slug: page.slug });
    return page.id;
  }

  // Institutional pages keep their edits as a draft until "Publish"; system and module pages only hold texts, so saving publishes them.
  async saveDraft(actor: Actor, id: string, input: SavePageInput): Promise<void> {
    const page = await this.find(id);
    const content = await this.contentFrom(page, input);
    const slug = !isProtected(page.kind) && input.slug && input.slug !== page.slug ? input.slug : page.slug;
    if (slug !== page.slug) await this.assertSlugAvailable(slug, page.id);

    await this.deps.pages.save({ ...page, slug, draft: content }, actor.userId);
    if (slug !== page.slug) await this.deps.slugRedirects.slugChanged({ kind: "page", slug: page.slug }, { kind: "page", slug });
    await this.record(actor, "page.saved", page, { title: content.title, slug, blocks: content.blocks.length }, { slug: page.slug, title: page.draft.title });
    if (isProtected(page.kind)) await this.publish(actor, id);
  }

  async publish(actor: Actor, id: string): Promise<void> {
    const page = await this.find(id);
    if (!page.draft.title.trim()) throw new PageTitleRequired();
    const at = this.deps.clock.now();
    await this.deps.pages.save({ ...page, status: "published", published: page.draft, publishedAt: at }, actor.userId);
    await this.deps.pages.addVersion(id, page.draft, actor.userId, at);
    await this.record(actor, "page.published", page, { title: page.draft.title });
  }

  async unpublish(actor: Actor, id: string): Promise<void> {
    const page = await this.find(id);
    if (isProtected(page.kind)) throw new PageProtected("unpublish");
    await this.deps.pages.save({ ...page, status: "hidden" }, actor.userId);
    await this.record(actor, "page.unpublished", page, { status: "hidden" }, { status: page.status });
  }

  // The restoration only replaces the draft: the storefront changes at the next publication (BO-07 §1).
  async restoreVersion(actor: Actor, id: string, versionId: string): Promise<void> {
    const page = await this.find(id);
    const version = await this.deps.pages.findVersion(id, versionId);
    if (!version) throw new PageVersionNotFound();
    // A version may name a media deleted since: the draft must not point at a missing file.
    await assertUsableMedia(this.deps.media, mediaIdsOfContent(version.content), { kinds: PAGE_IMAGE });
    await this.deps.pages.save({ ...page, draft: version.content }, actor.userId);
    await this.record(actor, "page.restored", page, { versionId, title: version.content.title });
  }

  // Publish, hide or delete several pages at once (BO-03.2): each page goes through the rules of a single action
  // (title required, system and module pages never hidden or deleted, journal), and the result tells which ones were refused.
  bulk(actor: Actor, action: BulkPageAction, ids: readonly string[]): Promise<BulkResult> {
    return runBulk(
      ids,
      async (id) => {
        const page = await this.deps.pages.findById(id);
        return page ? { name: page.draft.title || page.slug } : null;
      },
      (id) => (action === "publish" ? this.publish(actor, id) : action === "hide" ? this.unpublish(actor, id) : this.remove(actor, id)),
    );
  }

  async duplicate(actor: Actor, id: string): Promise<string> {
    const page = await this.find(id);
    if (isProtected(page.kind)) throw new PageProtected("blocks");
    // A block image may have been removed from the library since the source was saved.
    await assertUsableMedia(this.deps.media, mediaIdsOfContent(page.draft), { kinds: PAGE_IMAGE });
    const slug = await this.freeSlug(`${page.slug}-copie`);
    const copy = await this.deps.pages.create(
      { slug, kind: "institutional", status: "draft", draft: { ...page.draft, title: `${page.draft.title} (copie)` }, published: null, publishedAt: null, settings: {}, position: 0 },
      actor.userId,
    );
    await this.deps.slugRedirects.slugChanged(null, { kind: "page", slug });
    await this.record(actor, "page.duplicated", copy, { from: page.slug, slug });
    return copy.id;
  }

  async remove(actor: Actor, id: string): Promise<void> {
    const page = await this.find(id);
    if (isProtected(page.kind)) throw new PageProtected("delete");
    await this.deps.pages.softDelete(id, actor.userId);
    await this.record(actor, "page.deleted", page, undefined, { slug: page.slug, title: page.draft.title });
  }

  async saveContactSettings(actor: Actor, raw: unknown): Promise<void> {
    const settings = contactSettingsSchema.parse(raw);
    const missing = missingProtectedSubjects(settings.subjects);
    if (missing.length > 0) throw new ContactSubjectRequired(missing);
    const page = await this.findBySlug("contact");
    await this.deps.pages.save({ ...page, settings }, actor.userId);
    await this.record(actor, "page.settings_saved", page, { ...settings }, { ...page.settings });
  }

  async saveModuleOptions(actor: Actor, slug: string, raw: unknown): Promise<void> {
    const options = moduleOptionsSchema.parse(raw);
    const page = await this.findBySlug(slug);
    await this.deps.pages.save({ ...page, settings: options }, actor.userId);
    await this.record(actor, "page.settings_saved", page, { ...options }, { ...page.settings });
  }

  private async contentFrom(page: Page, input: SavePageInput): Promise<PageContent> {
    const title = input.title.trim();
    if (!title) throw new PageTitleRequired();
    const blocks = hasBlocks(page.kind) ? blocksSchema.parse(input.blocks) : [];
    await assertUsableMedia(this.deps.media, [...mediaIdsOfBlocks(blocks), input.bannerId, input.seoImageId], { kinds: PAGE_IMAGE });
    return {
      title,
      lead: input.lead.trim(),
      blocks,
      bannerId: input.bannerId,
      seoTitle: input.seoTitle.trim(),
      seoDescription: input.seoDescription.trim(),
      seoImageId: input.seoImageId,
    };
  }

  private async assertSlugAvailable(slug: string, exceptId?: string): Promise<void> {
    if (!SLUG_FORMAT.test(slug) || slug.length > 80) throw new PageSlugUnavailable(slug, "invalid");
    if (RESERVED_SLUGS.includes(slug)) throw new PageSlugUnavailable(slug, "reserved");
    if (await this.deps.pages.slugTaken(slug, exceptId)) throw new PageSlugUnavailable(slug, "taken");
  }

  private async freeSlug(wanted: string): Promise<string> {
    let candidate = slugify(wanted);
    for (let attempt = 2; await this.deps.pages.slugTaken(candidate); attempt += 1) candidate = `${slugify(wanted)}-${attempt}`;
    return candidate;
  }

  private async find(id: string): Promise<Page> {
    const page = await this.deps.pages.findById(id);
    if (!page) throw new PageNotFound();
    return page;
  }

  private async findBySlug(slug: string): Promise<Page> {
    const page = await this.deps.pages.findBySlug(slug);
    if (!page) throw new PageNotFound();
    return page;
  }

  private record(actor: Actor, action: string, page: Pick<Page, "id">, after?: Record<string, unknown>, before?: Record<string, unknown>): Promise<void> {
    return this.deps.auditLog.record({ userId: actor.userId, action, module: AUDIT_MODULE, entityType: "page", entityId: page.id, after, before });
  }
}
