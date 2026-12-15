import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaPageTrash } from "./prisma-page-trash";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
const content = (bannerId: string, galleryIds: string[]) => ({ title: "Titre", lead: "", bannerId, seoImageId: null, seoTitle: "", seoDescription: "", blocks: [{ id: "g1", type: "gallery", title: "Galerie", imageIds: galleryIds }] });

describe("PrismaPageTrash against PostgreSQL", () => {
  const trash = new PrismaPageTrash(prisma);
  beforeEach(() => prisma.page.deleteMany());
  afterAll(async () => {
    await prisma.page.deleteMany();
    await prisma.$disconnect();
  });

  it("reports the media of a page whose content the current block schema no longer accepts", async () => {
    await prisma.page.create({ data: { slug: "old-schema", kind: "institutional", title: "Old", blocks: [{ type: "legacy", imageId: "legacy-image" }], deletedAt: daysAgo(40) } });

    expect((await trash.purgeDeletedBefore(daysAgo(30))).mediaIds).toEqual(["legacy-image"]);
  });

  it("[BO-03.4] purges a page trashed for more than 30 days with its versions, and reports the media of the draft, the published content and every version", async () => {
    const gone = await prisma.page.create({
      data: {
        slug: "gone",
        kind: "institutional",
        title: "Gone",
        bannerId: "draft-banner",
        blocks: [{ id: "g1", type: "gallery", title: "Galerie", imageIds: ["draft-gallery"] }],
        published: content("published-banner", ["published-gallery"]),
        deletedAt: daysAgo(40),
        versions: { create: [{ content: content("old-banner", ["old-gallery"]) }, { content: content("older-banner", []) }] },
      },
    });
    await prisma.page.create({ data: { slug: "recent", kind: "institutional", title: "Recent", deletedAt: daysAgo(3), versions: { create: { content: content("kept", []) } } } });
    await prisma.page.create({ data: { slug: "live", kind: "institutional", title: "Live" } });

    const result = await trash.purgeDeletedBefore(daysAgo(30));

    expect(result.purged).toBe(1);
    expect([...result.mediaIds].sort()).toEqual(["draft-banner", "draft-gallery", "old-banner", "old-gallery", "older-banner", "published-banner", "published-gallery"]);
    expect(await prisma.pageVersion.count({ where: { pageId: gone.id } })).toBe(0);
    expect(await prisma.pageVersion.count()).toBe(1);
    expect((await prisma.page.findMany({ orderBy: { slug: "asc" } })).map((row) => row.slug)).toEqual(["live", "recent"]);
  });
});
