import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryPageRepository } from "../testing/in-memory-pages";
import { EMPTY_CONTENT, type PageContent, type PageStatus } from "./page";
import { pageTrashBin } from "./page-trash";

const actor = { userId: "u1" };
const content = (title: string): PageContent => ({ ...EMPTY_CONTENT, title });

async function trashed(pages: InMemoryPageRepository, slug: string, options: { status: PageStatus; published: boolean }): Promise<string> {
  const page = await pages.create(
    { slug, kind: "institutional", status: options.status, draft: content(`Titre ${slug}`), published: options.published ? content(`Titre ${slug}`) : null, publishedAt: options.published ? pages.now : null, settings: {}, position: 0 },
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
    const id = await trashed(pages, "histoire", { status: "published", published: true });
    await pages.create({ slug: "vivante", kind: "institutional", status: "published", draft: content("Vivante"), published: null, publishedAt: null, settings: {}, position: 0 }, "u1");

    expect(await bin.list()).toEqual([{ kind: "page", id, name: "Titre histoire", detail: "/histoire", deletedAt: pages.now }]);
  });

  it.each(["published", "hidden", "draft"] as const)("[BO-03.4] (decision of 16 Dec 2026) restores a %s page with the status it had before its deletion", async (status) => {
    const { pages, auditLog, bin } = setup();
    const id = await trashed(pages, "histoire", { status, published: status !== "draft" });

    expect(await bin.restore(actor, "page", id)).toEqual({ name: "Titre histoire", hidden: false });

    expect(await pages.findById(id)).toMatchObject({ status });
    expect(auditLog.entries[0]).toMatchObject({ action: "page.restored_from_trash", module: "pages", entityType: "page", entityId: id, after: { deletedAt: null } });
  });

  it("[BO-03.4] brings back hidden a page that was live but has no published content any more", async () => {
    const { pages, bin } = setup();
    const id = await trashed(pages, "vide", { status: "published", published: false });

    expect(await bin.restore(actor, "page", id)).toMatchObject({ hidden: true });

    expect(await pages.findById(id)).toMatchObject({ status: "hidden" });
  });

  it("[BO-03.4] a page deleted before the status was kept comes back hidden if it had been published, otherwise as a draft", async () => {
    const { pages, bin } = setup();
    const published = await trashed(pages, "ancienne", { status: "published", published: true });
    const draft = await trashed(pages, "ancien-brouillon", { status: "draft", published: false });
    for (const id of [published, draft]) {
      const index = pages.pages.findIndex((page) => page.id === id);
      const { statusBeforeDeletion: _dropped, ...legacy } = pages.pages[index]!;
      pages.pages[index] = legacy;
    }

    expect(await bin.restore(actor, "page", published)).toMatchObject({ hidden: true });
    expect(await bin.restore(actor, "page", draft)).toMatchObject({ hidden: false });

    expect(await pages.findById(published)).toMatchObject({ status: "hidden" });
    expect(await pages.findById(draft)).toMatchObject({ status: "draft" });
  });

  it("refuses a page that is not in the trash", async () => {
    const { pages, bin } = setup();
    const alive = (await pages.create({ slug: "vivante", kind: "institutional", status: "published", draft: content("Vivante"), published: null, publishedAt: null, settings: {}, position: 0 }, "u1")).id;

    await expect(bin.restore(actor, "page", alive)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
