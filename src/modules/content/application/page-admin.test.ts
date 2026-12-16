import { beforeEach, describe, expect, it } from "vitest";
import { RecordingSlugRedirects } from "@/modules/seo/testing/recording-slug-redirects";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { MediaNotUsable } from "@/shared/kernel/media-references";
import { fixedClock } from "@/shared/kernel/clock";
import type { MediaUsability } from "@/shared/kernel/media-references";
import { InMemoryPageRepository, NO_USABILITY } from "../testing/in-memory-pages";
import { ContactSubjectRequired, PageProtected, PageSlugUnavailable, PageTitleRequired } from "./page-errors";
import { PageAdmin, type SavePageInput } from "./page-admin";

const actor = { userId: "user-1" };
const now = new Date("2026-12-12T10:00:00Z");
const paragraph = (value: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: value }] }] });
const input = (overrides: Partial<SavePageInput> = {}): SavePageInput => ({
  title: "À propos",
  slug: "a-propos",
  lead: "Qui sommes-nous",
  blocks: [{ id: "b1", type: "text", title: "Titre", body: paragraph("Bonjour") }],
  bannerId: null,
  seoTitle: "",
  seoDescription: "",
  seoImageId: null,
  ...overrides,
});

describe("PageAdmin", () => {
  let pages: InMemoryPageRepository;
  let auditLog: InMemoryAuditLog;
  let media: MediaUsability;
  let slugRedirects: RecordingSlugRedirects;
  let admin: PageAdmin;

  beforeEach(() => {
    pages = new InMemoryPageRepository();
    auditLog = new InMemoryAuditLog();
    media = NO_USABILITY;
    slugRedirects = new RecordingSlugRedirects();
    admin = new PageAdmin({ pages, auditLog, clock: fixedClock(now), slugRedirects, media: { usabilityOf: (ids) => media.usabilityOf(ids) } });
  });

  async function institutional(slug = "a-propos"): Promise<string> {
    return admin.create(actor, { title: "À propos", slug });
  }

  it("[BO-07.2] creates an institutional page in draft, not yet served", async () => {
    const id = await institutional();
    const page = await pages.findById(id);

    expect(page).toMatchObject({ slug: "a-propos", kind: "institutional", status: "draft", published: null });
    expect(auditLog.actions()).toEqual(["page.created"]);
  });

  it("[BO-07.7] redirects the old address of a page whose slug changes, and frees the address of a new page", async () => {
    const id = await institutional("histoire");
    await admin.saveDraft(actor, id, input({ slug: "histoire" }));
    await admin.saveDraft(actor, id, input({ slug: "notre-histoire" }));

    expect(slugRedirects.calls).toEqual([
      { previous: null, current: { kind: "page", slug: "histoire" } },
      { previous: { kind: "page", slug: "histoire" }, current: { kind: "page", slug: "notre-histoire" } },
    ]);
  });

  it("[BO-07.2] refuses the slugs that belong to the application and the ones already used", async () => {
    await expect(admin.create(actor, { title: "Store", slug: "store" })).rejects.toBeInstanceOf(PageSlugUnavailable);
    await expect(admin.create(actor, { title: "Panier", slug: "panier" })).rejects.toBeInstanceOf(PageSlugUnavailable);
    await expect(admin.create(actor, { title: "Not a slug", slug: "Not A Slug" })).rejects.toBeInstanceOf(PageSlugUnavailable);
    await institutional();
    await expect(institutional()).rejects.toBeInstanceOf(PageSlugUnavailable);
  });

  it("[BO-07.1] keeps the edits in the draft until the page is published", async () => {
    const id = await institutional();
    await admin.publish(actor, id);
    await admin.saveDraft(actor, id, input({ lead: "Nouveau chapeau" }));

    const page = await pages.findById(id);
    expect(page?.draft.lead).toBe("Nouveau chapeau");
    expect(page?.published?.lead).toBe("");

    await admin.publish(actor, id);
    expect((await pages.findById(id))?.published?.lead).toBe("Nouveau chapeau");
  });

  it("[BO-07.1] sanitizes the rich text of the blocks before saving", async () => {
    const id = await institutional();
    const dirty = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "lien", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }] }] };

    await admin.saveDraft(actor, id, input({ blocks: [{ id: "b1", type: "text", title: "T", body: dirty }] }));

    const block = (await pages.findById(id))?.draft.blocks[0];
    expect(JSON.stringify(block)).not.toContain("javascript");
  });

  it("[BO-07.3] every publication creates a version that can be restored as a draft", async () => {
    const id = await institutional();
    await admin.saveDraft(actor, id, input({ lead: "Première" }));
    await admin.publish(actor, id);
    await admin.saveDraft(actor, id, input({ lead: "Deuxième" }));
    await admin.publish(actor, id);

    const versions = await pages.listVersions(id);
    expect(versions).toHaveLength(2);
    const first = versions.find((version) => version.content.lead === "Première");
    await admin.restoreVersion(actor, id, first?.id ?? "");

    const page = await pages.findById(id);
    expect(page?.draft.lead).toBe("Première");
    expect(page?.published?.lead).toBe("Deuxième");
    expect(auditLog.actions()).toContain("page.restored");
  });

  it("[BO-07.3] refuses to restore a version whose media no longer exists", async () => {
    const id = await institutional();
    const blocks = [{ id: "b1", type: "section", eyebrow: "", name: "", title: "T", body: paragraph("x"), imageId: "media-1", caption: "", imagePosition: "auto" }];
    await admin.saveDraft(actor, id, input({ blocks }));
    await admin.publish(actor, id);
    const [version] = await pages.listVersions(id);
    media = { usabilityOf: async () => [] };

    await expect(admin.restoreVersion(actor, id, version?.id ?? "")).rejects.toBeInstanceOf(MediaNotUsable);
  });

  it("refuses to save a page without a title", async () => {
    const id = await institutional();
    await expect(admin.saveDraft(actor, id, input({ title: "  " }))).rejects.toBeInstanceOf(PageTitleRequired);
  });

  it("[BO-07.3] system and module pages cannot be deleted, unpublished or renamed", async () => {
    const contact = await pages.create({ slug: "contact", kind: "system", status: "published", draft: { title: "Contact", lead: "", blocks: [], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null }, published: null, publishedAt: null, settings: {}, position: 1 }, "seed");

    await expect(admin.remove(actor, contact.id)).rejects.toBeInstanceOf(PageProtected);
    await expect(admin.unpublish(actor, contact.id)).rejects.toBeInstanceOf(PageProtected);
    await admin.saveDraft(actor, contact.id, input({ title: "Contactez-nous", slug: "ecrire-nous" }));
    expect((await pages.findById(contact.id))?.slug).toBe("contact");
  });

  it("[BO-07.3] the delivery page keeps its address and cannot be deleted, but keeps its blocks and its draft", async () => {
    const delivery = await pages.create({ slug: "livraison-retours", kind: "institutional", status: "published", draft: { title: "Livraison et retours", lead: "", blocks: [], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null }, published: null, publishedAt: null, settings: {}, position: 1 }, "seed");

    await admin.saveDraft(actor, delivery.id, input({ title: "Livraison", slug: "autre-adresse", lead: "Nouveau chapeau" }));
    expect((await pages.findById(delivery.id))?.slug).toBe("livraison-retours");
    expect((await pages.findById(delivery.id))?.draft.lead).toBe("Nouveau chapeau");
    await expect(admin.remove(actor, delivery.id)).rejects.toBeInstanceOf(PageProtected);
    await expect(admin.create(actor, { title: "Doublon", slug: "livraison-retours" })).rejects.toThrow();
  });

  it("[BO-07.1] saving a system page publishes its texts straight away and ignores any block", async () => {
    const contact = await pages.create({ slug: "contact", kind: "system", status: "published", draft: { title: "Contact", lead: "", blocks: [], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null }, published: null, publishedAt: null, settings: {}, position: 1 }, "seed");

    await admin.saveDraft(actor, contact.id, input({ title: "Contactez-nous" }));

    const page = await pages.findById(contact.id);
    expect(page?.published?.title).toBe("Contactez-nous");
    expect(page?.published?.blocks).toEqual([]);
  });

  it("deletes an institutional page and frees it from the storefront", async () => {
    const id = await institutional();
    await admin.remove(actor, id);
    expect(await pages.findById(id)).toBeNull();
    expect(auditLog.actions()).toContain("page.deleted");
  });

  it("duplicates a page into a new draft with a free slug", async () => {
    const id = await institutional();
    await admin.saveDraft(actor, id, input());
    const copyId = await admin.duplicate(actor, id);

    const copy = await pages.findById(copyId);
    expect(copy).toMatchObject({ slug: "a-propos-copie", status: "draft", published: null });
    expect(copy?.draft.title).toBe("À propos (copie)");
  });

  it("[BO-03.6] refuses to duplicate a page whose media no longer exists", async () => {
    const id = await institutional();
    const blocks = [{ id: "b1", type: "section", eyebrow: "", name: "", title: "T", body: paragraph("x"), imageId: "media-1", caption: "", imagePosition: "auto" }];
    await admin.saveDraft(actor, id, input({ blocks }));
    media = { usabilityOf: async () => [] };

    await expect(admin.duplicate(actor, id)).rejects.toBeInstanceOf(MediaNotUsable);
    expect(pages.pages).toHaveLength(1);
  });

  describe("bulk actions [BO-03.2]", () => {
    async function protectedPage(slug: string): Promise<string> {
      const created = await pages.create({ slug, kind: "system", status: "published", draft: { title: slug, lead: "", blocks: [], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null }, published: null, publishedAt: null, settings: {}, position: 1 }, "seed");
      return created.id;
    }

    it("publishes several pages and journals each one", async () => {
      const first = await institutional("premiere");
      const second = await institutional("seconde");

      const result = await admin.bulk(actor, "publish", [first, second]);

      expect(result).toEqual({ done: [first, second], failed: [] });
      expect([first, second].map((id) => pages.pages.find((page) => page.id === id)?.status)).toEqual(["published", "published"]);
      expect(auditLog.actions()).toContain("page.published");
    });

    it("applies the rules of a single action: system and module pages are never hidden or deleted", async () => {
      const own = await institutional("premiere");
      await admin.publish(actor, own);
      const system = await protectedPage("contact");

      const hidden = await admin.bulk(actor, "hide", [own, system]);
      const deleted = await admin.bulk(actor, "delete", [system]);

      expect(hidden.done).toEqual([own]);
      expect(hidden.failed).toEqual([{ id: system, name: "contact", code: "PAGE_PROTECTED" }]);
      expect(deleted.done).toEqual([]);
      expect(await pages.findById(system)).not.toBeNull();
    });

    it("deletes several pages into the trash and journals each one", async () => {
      const first = await institutional("premiere");
      const second = await institutional("seconde");

      const result = await admin.bulk(actor, "delete", [first, second, "missing"]);

      expect(result.done).toEqual([first, second]);
      expect(result.failed).toEqual([{ id: "missing", name: "missing", code: "NOT_FOUND" }]);
      expect(auditLog.actions().filter((action) => action === "page.deleted")).toHaveLength(2);
    });
  });

  it("[BO-07 §5] refuses a PDF or an SVG in a block, as banner or as share image", async () => {
    const id = await institutional();
    const section = (imageId: string) => [{ id: "b1", type: "section", eyebrow: "", name: "", title: "T", body: paragraph("x"), imageId, caption: "", imagePosition: "auto" }];

    await expect(admin.saveDraft(actor, id, input({ blocks: section("brochure.pdf") }))).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.saveDraft(actor, id, input({ bannerId: "banner.svg" }))).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.saveDraft(actor, id, input({ seoImageId: "share.pdf" }))).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.saveDraft(actor, id, input({ blocks: section("photo"), bannerId: "banner" }))).resolves.toBeUndefined();
  });

  it("refuses a media without alternative text in a block", async () => {
    const id = await institutional();
    media = { usabilityOf: async (ids) => ids.map((mediaId) => ({ id: mediaId, hasAlt: false })) };

    const blocks = [{ id: "b1", type: "section", eyebrow: "", name: "", title: "T", body: paragraph("x"), imageId: "media-1", caption: "", imagePosition: "auto" }];
    await expect(admin.saveDraft(actor, id, input({ blocks }))).rejects.toBeInstanceOf(MediaNotUsable);
  });

  it("[BO-07.4] saves the contact settings, which must keep the subjects used by the site buttons", async () => {
    const contact = await pages.create({ slug: "contact", kind: "system", status: "published", draft: { title: "Contact", lead: "", blocks: [], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null }, published: null, publishedAt: null, settings: {}, position: 1 }, "seed");

    await expect(admin.saveContactSettings(actor, { subjects: ["Question"], redirectDelaySeconds: 5 })).rejects.toBeInstanceOf(ContactSubjectRequired);

    await admin.saveContactSettings(actor, { subjects: ["Question", "Devenir partenaire", "Devenir ambassadeur"], redirectDelaySeconds: 5 });
    const settings = (await pages.findById(contact.id))?.settings;
    expect(settings).toMatchObject({ redirectDelaySeconds: 5, subjects: ["Question", "Devenir partenaire", "Devenir ambassadeur"] });
    expect(auditLog.actions()).toContain("page.settings_saved");
  });

  it("refuses a redirect delay outside 0 to 10 seconds", async () => {
    await pages.create({ slug: "contact", kind: "system", status: "published", draft: { title: "Contact", lead: "", blocks: [], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null }, published: null, publishedAt: null, settings: {}, position: 1 }, "seed");
    await expect(admin.saveContactSettings(actor, { subjects: ["Devenir partenaire", "Devenir ambassadeur"], redirectDelaySeconds: 11 })).rejects.toThrow();
  });
});
