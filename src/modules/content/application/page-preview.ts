import type { PageRepository } from "../ports/page-repository";
import type { PageContent, PageKind } from "./page";

const VERSION_SEPARATOR = ":";

// What a signed preview link of a page is signed for: the page, or one of its saved versions (BO-03.5, BO-07.3).
export function previewSubjectId(pageId: string, versionId?: string): string {
  return versionId ? `${pageId}${VERSION_SEPARATOR}${versionId}` : pageId;
}

export type PagePreview = { slug: string; kind: PageKind; content: PageContent };

// Reads the content to preview: the working draft, or a version, whatever the status of the page. Only reached with a
// valid signed link (15 minutes), and it only reads: nothing is published and nothing can be ordered from it.
export class PagePreviewReader {
  constructor(private readonly deps: { pages: PageRepository }) {}

  async execute(subjectId: string): Promise<PagePreview | null> {
    const [pageId, versionId] = subjectId.split(VERSION_SEPARATOR);
    if (!pageId) return null;
    const page = await this.deps.pages.findById(pageId);
    if (!page) return null;
    if (!versionId) return { slug: page.slug, kind: page.kind, content: page.draft };
    const version = await this.deps.pages.findVersion(pageId, versionId);
    return version ? { slug: page.slug, kind: page.kind, content: version.content } : null;
  }
}
