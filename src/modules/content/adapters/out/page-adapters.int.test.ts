import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { disconnect, media, pages } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaPageMediaUsage } from "./prisma-page-media-usage";

const actor = { userId: "user-1" };
const paragraph = (value: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: value }] }] });
const MEDIA_ID = "int-page-media";

async function createMedia(): Promise<void> {
  await prisma.media.upsert({ where: { id: MEDIA_ID }, update: { alt: "Atelier" }, create: { id: MEDIA_ID, originalName: "atelier.jpg", mime: "image/webp", sizeKb: 10, alt: "Atelier" } });
}

async function reset(): Promise<void> {
  await prisma.pageVersion.deleteMany();
  await prisma.page.deleteMany();
  await prisma.auditLogEntry.deleteMany();
}

describe("page adapters against PostgreSQL", () => {
  beforeEach(reset);
  afterAll(async () => {
    await reset();
    await prisma.media.deleteMany({ where: { id: MEDIA_ID } });
    await disconnect();
  });

  it("[BO-07.1] the storefront only sees the published content, never the draft", async () => {
    const id = await pages.admin((admin) => admin.create(actor, { title: "À propos", slug: "a-propos" }));
    expect(await pages.published.bySlug("a-propos")).toBeNull();

    const input = (lead: string) => ({ title: "À propos", slug: "a-propos", lead, blocks: [{ id: "b1", type: "text", title: "Titre", body: paragraph("Bonjour") }], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null });
    await pages.admin((admin) => admin.saveDraft(actor, id, input("Premier chapeau")));
    await pages.admin((admin) => admin.publish(actor, id));
    await pages.admin((admin) => admin.saveDraft(actor, id, input("Chapeau modifié")));

    const live = await pages.published.bySlug("a-propos");
    expect(live?.lead).toBe("Premier chapeau");
    expect(live?.blocks).toHaveLength(1);
    expect((await pages.queries.findById(id))?.draft.lead).toBe("Chapeau modifié");
  });

  it("[BO-07.3] restores a previous version as a draft, and writes the journal in the same transaction", async () => {
    const id = await pages.admin((admin) => admin.create(actor, { title: "FAQ", slug: "faq" }));
    const save = (lead: string) => pages.admin((admin) => admin.saveDraft(actor, id, { title: "FAQ", slug: "faq", lead, blocks: [], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null }));
    await save("Version A");
    await pages.admin((admin) => admin.publish(actor, id));
    await save("Version B");
    await pages.admin((admin) => admin.publish(actor, id));

    const versions = await pages.queries.listVersions(id);
    expect(versions).toHaveLength(2);
    const versionA = versions.find((version) => version.content.lead === "Version A");
    await pages.admin((admin) => admin.restoreVersion(actor, id, versionA?.id ?? ""));

    const page = await pages.queries.findById(id);
    expect(page?.draft.lead).toBe("Version A");
    expect(page?.published?.lead).toBe("Version B");
    expect(await prisma.auditLogEntry.count({ where: { module: "pages", action: "page.restored" } })).toBe(1);
  });

  it("[BO-07.3] a system page cannot be deleted, an institutional one disappears from the storefront", async () => {
    const contact = await prisma.page.create({ data: { slug: "contact", kind: "system", status: "published", title: "Contact", published: { title: "Contact", lead: "", blocks: [], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null }, publishedAt: new Date() } });
    await expect(pages.admin((admin) => admin.remove(actor, contact.id))).rejects.toMatchObject({ code: "PAGE_PROTECTED" });

    const id = await pages.admin((admin) => admin.create(actor, { title: "CGV", slug: "cgv" }));
    await pages.admin((admin) => admin.publish(actor, id));
    expect(await pages.published.bySlug("cgv")).not.toBeNull();
    await pages.admin((admin) => admin.remove(actor, id));
    expect(await pages.published.bySlug("cgv")).toBeNull();
    // The slug stays reserved by the deleted page: a new page cannot silently take its address back.
    await expect(pages.admin((admin) => admin.create(actor, { title: "CGV bis", slug: "cgv" }))).rejects.toMatchObject({ code: "PAGE_SLUG_UNAVAILABLE" });
  });

  it("[BO-07.4] the contact settings are read back by the public port, with defaults for what was never saved", async () => {
    await prisma.page.create({ data: { slug: "contact", kind: "system", status: "published", title: "Contact" } });
    expect((await pages.published.contactSettings()).redirectDelaySeconds).toBe(3);

    await pages.admin((admin) => admin.saveContactSettings(actor, { subjects: ["Autre demande", "Devenir partenaire", "Devenir ambassadeur"], redirectDelaySeconds: 6, buttonLabel: "Envoyer" }));

    expect(await pages.published.contactSettings()).toMatchObject({ redirectDelaySeconds: 6, buttonLabel: "Envoyer", subjects: ["Autre demande", "Devenir partenaire", "Devenir ambassadeur"] });
  });

  it("[BO-07.6] a media used by a page is reported as used, in the draft and in the published content", async () => {
    await createMedia();
    const id = await pages.admin((admin) => admin.create(actor, { title: "À propos", slug: "a-propos" }));
    await pages.admin((admin) =>
      admin.saveDraft(actor, id, { title: "À propos", slug: "a-propos", lead: "", blocks: [{ id: "b1", type: "section", imageId: MEDIA_ID }], bannerId: MEDIA_ID, seoTitle: "", seoDescription: "", seoImageId: null }),
    );

    const usages = await new PrismaPageMediaUsage(prisma).usagesOf([MEDIA_ID]);
    expect(usages.map((usage) => usage.field).sort()).toEqual(["banner", "block"]);
    expect(usages[0]).toMatchObject({ module: "content", entityType: "page", entityId: id });
    expect((await media.library.detail(MEDIA_ID)).usages.length).toBeGreaterThanOrEqual(2);
  });
});
