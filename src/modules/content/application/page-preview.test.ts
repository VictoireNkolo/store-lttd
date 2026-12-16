import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryPageRepository } from "../testing/in-memory-pages";
import { PagePreviewReader, previewSubjectId } from "./page-preview";

const content = (title: string) => ({ title, lead: "", blocks: [], bannerId: null, seoTitle: "", seoDescription: "", seoImageId: null });

describe("page preview [BO-03.5]", () => {
  let pages: InMemoryPageRepository;
  let preview: PagePreviewReader;

  beforeEach(() => {
    pages = new InMemoryPageRepository();
    preview = new PagePreviewReader({ pages });
  });

  it("shows the draft of a page that was never published, without publishing it", async () => {
    const page = await pages.create({ slug: "a-propos", kind: "institutional", status: "draft", draft: content("Brouillon"), published: null, publishedAt: null, settings: {}, position: 0 }, "u1");

    const result = await preview.execute(previewSubjectId(page.id));

    expect(result?.content.title).toBe("Brouillon");
    expect((await pages.findById(page.id))?.status).toBe("draft");
  });

  it("shows a saved version instead of the draft", async () => {
    const page = await pages.create({ slug: "a-propos", kind: "institutional", status: "published", draft: content("Actuel"), published: content("Actuel"), publishedAt: null, settings: {}, position: 0 }, "u1");
    const version = await pages.addVersion(page.id, content("Ancienne"), "u1", new Date("2026-12-12T10:00:00Z"));

    expect((await preview.execute(previewSubjectId(page.id, version.id)))?.content.title).toBe("Ancienne");
  });

  it("finds nothing for a page or a version that does not exist", async () => {
    const page = await pages.create({ slug: "a-propos", kind: "institutional", status: "draft", draft: content("X"), published: null, publishedAt: null, settings: {}, position: 0 }, "u1");

    expect(await preview.execute("missing")).toBeNull();
    expect(await preview.execute(previewSubjectId(page.id, "missing"))).toBeNull();
  });
});
