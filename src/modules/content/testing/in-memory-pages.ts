import { hasUnpublishedChanges, type Page, type PageContent, type PageVersion } from "../application/page";
import { restoredPageStatus } from "../application/page-trash";
import type { TrashedRecord, TrashStore } from "@/shared/kernel/trash-bin";
import type { PageListItem, PageRepository } from "../ports/page-repository";

export class InMemoryPageRepository implements PageRepository, TrashStore<Page> {
  readonly pages: Page[] = [];
  readonly deleted = new Set<string>();
  readonly versions: PageVersion[] = [];
  now = new Date("2026-12-12T10:00:00Z");
  private sequence = 0;

  private live(): Page[] {
    return this.pages.filter((page) => !this.deleted.has(page.id));
  }

  async list(search?: string): Promise<PageListItem[]> {
    const term = search?.toLowerCase();
    return this.live()
      .filter((page) => !term || page.draft.title.toLowerCase().includes(term) || page.slug.includes(term))
      .map((page) => ({ id: page.id, slug: page.slug, kind: page.kind, status: page.status, position: page.position, updatedAt: page.updatedAt, title: page.draft.title, hasUnpublishedChanges: hasUnpublishedChanges(page) }));
  }

  async findById(id: string): Promise<Page | null> {
    return this.live().find((page) => page.id === id) ?? null;
  }

  async findBySlug(slug: string): Promise<Page | null> {
    return this.live().find((page) => page.slug === slug) ?? null;
  }

  async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    return this.pages.some((page) => page.slug === slug && page.id !== exceptId);
  }

  async create(page: Omit<Page, "id" | "updatedAt">, _userId?: string): Promise<Page> {
    this.sequence += 1;
    const created: Page = { ...page, id: `page-${this.sequence}`, updatedAt: this.now };
    this.pages.push(created);
    return created;
  }

  async save(page: Page, _userId?: string): Promise<Page> {
    const index = this.pages.findIndex((candidate) => candidate.id === page.id);
    this.pages[index] = { ...page, updatedAt: this.now };
    return this.pages[index] as Page;
  }

  async softDelete(id: string): Promise<void> {
    this.deleted.add(id);
    this.deletedAt.set(id, this.now);
    const index = this.pages.findIndex((page) => page.id === id);
    const page = this.pages[index];
    if (page) this.pages[index] = { ...page, status: "archived", statusBeforeDeletion: page.status };
  }

  readonly deletedAt = new Map<string, Date>();

  async listTrashed(): Promise<TrashedRecord<Page>[]> {
    return this.pages.filter((page) => this.deleted.has(page.id)).map((page) => ({ record: page, deletedAt: this.deletedAt.get(page.id) ?? this.now }));
  }

  async findTrashed(id: string): Promise<TrashedRecord<Page> | null> {
    return (await this.listTrashed()).find((item) => item.record.id === id) ?? null;
  }

  async restore(id: string, _actorId: string, options: { asHidden: boolean }): Promise<void> {
    this.deleted.delete(id);
    this.deletedAt.delete(id);
    const index = this.pages.findIndex((page) => page.id === id);
    const page = this.pages[index];
    if (page) {
      const { statusBeforeDeletion: _kept, ...rest } = page;
      this.pages[index] = { ...rest, status: restoredPageStatus(page, options.asHidden) };
    }
  }

  async addVersion(pageId: string, content: PageContent, authorId: string | null, at: Date): Promise<PageVersion> {
    const version: PageVersion = { id: `version-${this.versions.length + 1}`, pageId, content, authorId, createdAt: at };
    this.versions.push(version);
    return version;
  }

  async listVersions(pageId: string): Promise<PageVersion[]> {
    return this.versions.filter((version) => version.pageId === pageId).reverse();
  }

  async findVersion(pageId: string, versionId: string): Promise<PageVersion | null> {
    return this.versions.find((version) => version.pageId === pageId && version.id === versionId) ?? null;
  }
}

// Every media is usable; the identifier tells its kind: "*.pdf", "*.svg", otherwise a raster image.
export const NO_USABILITY = { usabilityOf: async (ids: string[]) => ids.map((id) => ({ id, hasAlt: true, kind: id.endsWith(".pdf") ? ("pdf" as const) : id.endsWith(".svg") ? ("svg" as const) : ("image" as const) })) };
