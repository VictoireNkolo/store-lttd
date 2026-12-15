import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaPageMediaUsage } from "./prisma-page-media-usage";

const content = (bannerId: string | null, seoImageId: string | null, galleryIds: string[]) => ({
  title: "Titre",
  lead: "",
  bannerId,
  seoImageId,
  seoTitle: "",
  seoDescription: "",
  blocks: [{ id: "g1", type: "gallery", title: "Galerie", imageIds: galleryIds }],
});

describe("PrismaPageMediaUsage against PostgreSQL", () => {
  const usage = new PrismaPageMediaUsage(prisma);
  beforeEach(() => prisma.page.deleteMany());
  afterAll(async () => {
    await prisma.page.deleteMany();
    await prisma.$disconnect();
  });

  it("[BO-07 §5] counts the media of the draft, of the published content, of every saved version, and of a trashed page", async () => {
    await prisma.page.create({
      data: {
        slug: "histoire",
        kind: "institutional",
        title: "Notre histoire",
        bannerId: "draft-banner",
        published: content("published-banner", null, ["published-gallery"]),
        versions: { create: [{ content: content("version-banner", "version-share", ["version-gallery"]) }] },
      },
    });
    await prisma.page.create({ data: { slug: "corbeille", kind: "institutional", title: "Corbeille", bannerId: "trashed-banner", deletedAt: new Date() } });

    const found = await usage.usagesOf(["draft-banner", "published-gallery", "version-banner", "version-share", "version-gallery", "trashed-banner", "unrelated"]);

    expect(found.map((item) => `${item.mediaId}:${item.field}`).sort()).toEqual([
      "draft-banner:banner",
      "published-gallery:block",
      "trashed-banner:banner",
      "version-banner:version",
      "version-gallery:version",
      "version-share:version",
    ]);
    expect(found.find((item) => item.mediaId === "version-banner")).toMatchObject({ module: "content", entityType: "page", entityName: "Notre histoire" });
  });

  it("[BO-07 §5] still protects the media of a version or a draft that the current block schema no longer accepts", async () => {
    await prisma.page.create({
      data: {
        slug: "ancienne",
        kind: "institutional",
        title: "Ancienne",
        blocks: [{ type: "gallery-v0", legacy: { imageIds: ["legacy-gallery"] }, imageId: "legacy-image" }],
        versions: { create: { content: { title: "Vieille", bannerId: "legacy-banner", blocks: "not even a list", extra: { seoImageId: "legacy-share" } } } },
      },
    });

    const found = await usage.usagesOf(["legacy-gallery", "legacy-image", "legacy-banner", "legacy-share"]);

    expect(found.map((item) => `${item.mediaId}:${item.field}`).sort()).toEqual(["legacy-banner:version", "legacy-gallery:block", "legacy-image:block", "legacy-share:version"]);
  });

  it("answers nothing for no identifier", async () => {
    expect(await usage.usagesOf([])).toEqual([]);
  });
});
