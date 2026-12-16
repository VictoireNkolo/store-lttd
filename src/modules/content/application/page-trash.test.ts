import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryPageRepository } from "../testing/in-memory-pages";
import { EMPTY_CONTENT, type PageContent } from "./page";
import { pageTrashBin } from "./page-trash";

const actor = { userId: "u1" };
const content = (title: string): PageContent => ({ ...EMPTY_CONTENT, title });

async function trashed(pages: InMemoryPageRepository, slug: string, options: { published: boolean }): Promise<string> {
  const page = await pages.create(
    { slug, kind: "institutional", status: "archived", draft: content(`Titre ${slug}`), published: options.published ? content(`Titre ${slug}`) : null, publishedAt: options.published ? pages.now : null, settings: {}, position: 0 },
    "u1",
  );
  await pages.softDelete(page.id);
  return page.id;
}

function setup() {
  const pages = new InMemoryPageRepository();
  const auditLog = new InMemoryAuditLog();
  return { pages, auditLog, bin: pageTrashBin({ store: pages, auditLog }) };
}

describe("page trash", () => {
  it("[BO-03.4] lists the deleted pages with their address, not the live ones", async () => {
    const { pages, bin } = setup();
    const id = await trashed(pages, "histoire", { published: true });
    await pages.create({ slug: "vivante", kind: "institutional", status: "published", draft: content("Vivante"), published: null, publishedAt: null, settings: {}, position: 0 }, "u1");

    expect(await bin.list()).toEqual([{ kind: "page", id, name: "Titre histoire", detail: "/histoire", deletedAt: pages.now }]);
  });

  it("[BO-03.4] brings back hidden a page that had been published: it is never live again by itself", async () => {
    const { pages, auditLog, bin } = setup();
    const id = await trashed(pages, "histoire", { published: true });

    expect(await bin.restore(actor, "page", id)).toEqual({ name: "Titre histoire", hidden: true });

    expect(await pages.findById(id)).toMatchObject({ status: "hidden", published: { title: "Titre histoire" } });
    expect(auditLog.entries[0]).toMatchObject({ action: "page.restored_from_trash", module: "pages", entityType: "page", entityId: id, after: { hidden: true } });
  });

  it("[BO-03.4] brings back as a draft a page that was never published", async () => {
    const { pages, bin } = setup();
    const id = await trashed(pages, "brouillon", { published: false });

    expect(await bin.restore(actor, "page", id)).toMatchObject({ hidden: false });

    expect(await pages.findById(id)).toMatchObject({ status: "draft" });
  });

  it("refuses a page that is not in the trash", async () => {
    const { pages, bin } = setup();
    const alive = (await pages.create({ slug: "vivante", kind: "institutional", status: "published", draft: content("Vivante"), published: null, publishedAt: null, settings: {}, position: 0 }, "u1")).id;

    await expect(bin.restore(actor, "page", alive)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
