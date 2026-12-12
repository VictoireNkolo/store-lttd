import type { Page, PageVersion, PageContent } from "../application/page";

export type PageListItem = Pick<Page, "id" | "slug" | "kind" | "status" | "position" | "updatedAt"> & { title: string; hasUnpublishedChanges: boolean };

export interface PageRepository {
  list(search?: string): Promise<PageListItem[]>;
  findById(id: string): Promise<Page | null>;
  findBySlug(slug: string): Promise<Page | null>;
  // Deleted pages keep their slug in the database, so they count as taken.
  slugTaken(slug: string, exceptId?: string): Promise<boolean>;
  create(page: Omit<Page, "id" | "updatedAt">, userId: string): Promise<Page>;
  save(page: Page, userId: string): Promise<Page>;
  softDelete(id: string, userId: string): Promise<void>;
  addVersion(pageId: string, content: PageContent, authorId: string | null, at: Date): Promise<PageVersion>;
  listVersions(pageId: string): Promise<PageVersion[]>;
  findVersion(pageId: string, versionId: string): Promise<PageVersion | null>;
}
