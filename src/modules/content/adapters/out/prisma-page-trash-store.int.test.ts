import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaPageRepository } from "./prisma-page-repository";
import { PrismaPageTrashStore } from "./prisma-page-trash-store";

describe("PrismaPageTrashStore against PostgreSQL", () => {
  const store = new PrismaPageTrashStore(prisma);
  const clean = () => prisma.page.deleteMany({ where: { slug: { startsWith: "trash-store-" } } });
  beforeEach(clean);
  afterAll(async () => {
    await clean();
    await prisma.$disconnect();
  });

  const page = (slug: string, deletedAt: Date | null, extra: object = {}) =>
    prisma.page.create({ data: { slug: `trash-store-${slug}`, kind: "institutional", title: `Titre ${slug}`, status: deletedAt ? "archived" : "published", deletedAt, ...extra } });

  it("[BO-03.4] lists the deleted pages, most recent first, and finds one by identifier", async () => {
    const older = await page("older", new Date("2026-12-01T10:00:00Z"));
    await page("newer", new Date("2026-12-05T10:00:00Z"));
    const live = await page("live", null);

    const trashed = (await store.listTrashed()).filter((item) => item.record.slug.startsWith("trash-store-"));
    expect(trashed.map((item) => item.record.slug)).toEqual(["trash-store-newer", "trash-store-older"]);
    expect((await store.findTrashed(older.id))?.record).toMatchObject({ draft: { title: "Titre older" } });
    expect(await store.findTrashed(live.id)).toBeNull();
  });

  it("[BO-03.4] (decision of 16 Dec 2026) deleting keeps the status, restoring gives it back", async () => {
    const repository = new PrismaPageRepository(prisma);
    const content = { title: "En ligne", lead: "", blocks: [], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null };
    const live = await page("kept-live", null, { published: content, publishedAt: new Date() });
    const hidden = await page("kept-hidden", null, { status: "hidden", published: content, publishedAt: new Date() });

    await repository.softDelete(live.id, "user-1");
    await repository.softDelete(hidden.id, "user-1");
    expect(await prisma.page.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({ status: "archived", statusBeforeDeletion: "published" });

    await store.restore(live.id, "user-1", { asHidden: false });
    await store.restore(hidden.id, "user-1", { asHidden: false });

    expect(await prisma.page.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({ status: "published", statusBeforeDeletion: null, deletedAt: null });
    expect(await repository.findById(hidden.id)).toMatchObject({ status: "hidden", published: { title: "En ligne" } });
  });

  it("[BO-03.4] a page deleted before the status was kept comes back hidden or as a draft", async () => {
    const repository = new PrismaPageRepository(prisma);
    const content = { title: "Publié", lead: "", blocks: [], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null };
    const published = await page("published", new Date(), { published: content, publishedAt: new Date() });
    const never = await page("never", new Date());

    await store.restore(published.id, "user-1", { asHidden: true });
    await store.restore(never.id, "user-1", { asHidden: false });

    expect(await repository.findById(published.id)).toMatchObject({ status: "hidden", published: { title: "Publié" } });
    expect(await repository.findById(never.id)).toMatchObject({ status: "draft" });
    expect((await prisma.page.findUniqueOrThrow({ where: { id: never.id } })).deletedAt).toBeNull();
  });
});
