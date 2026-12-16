import type { Page as PageRow, PageVersion as PageVersionRow, Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { blocksSchema } from "../../application/page-blocks";
import { EMPTY_CONTENT, hasUnpublishedChanges, type Page, type PageContent, type PageVersion } from "../../application/page";
import type { PageListItem, PageRepository } from "../../ports/page-repository";

const notDeleted = { deletedAt: null };

// Blocks are stored sanitized; parsing them again types them and drops anything the schema no longer knows.
export function parseContent(raw: unknown): PageContent {
  const content = (raw ?? {}) as Partial<Omit<PageContent, "blocks">> & { blocks?: unknown };
  return {
    ...EMPTY_CONTENT,
    ...content,
    blocks: blocksSchema.catch([]).parse(content.blocks ?? []),
  };
}

function draftOf(row: PageRow): PageContent {
  return {
    title: row.title,
    lead: row.lead,
    blocks: blocksSchema.catch([]).parse(row.blocks),
    bannerId: row.bannerId,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    seoImageId: row.seoImageId,
  };
}

export function toDomain(row: PageRow): Page {
  return {
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    status: row.status,
    draft: draftOf(row),
    published: row.published ? parseContent(row.published) : null,
    publishedAt: row.publishedAt,
    settings: (row.settings ?? {}) as Record<string, unknown>,
    position: row.position,
    updatedAt: row.updatedAt,
    ...(row.statusBeforeDeletion ? { statusBeforeDeletion: row.statusBeforeDeletion } : {}),
  };
}

function draftColumns(draft: PageContent) {
  return {
    title: draft.title,
    lead: draft.lead,
    blocks: draft.blocks as unknown as Prisma.InputJsonValue,
    bannerId: draft.bannerId,
    seoTitle: draft.seoTitle,
    seoDescription: draft.seoDescription,
    seoImageId: draft.seoImageId,
  };
}

function toVersion(row: PageVersionRow): PageVersion {
  return { id: row.id, pageId: row.pageId, content: parseContent(row.content), authorId: row.authorId, createdAt: row.createdAt };
}

export class PrismaPageRepository implements PageRepository {
  constructor(private readonly client: TransactionClient) {}

  async list(search?: string): Promise<PageListItem[]> {
    const term = search?.trim();
    const rows = await this.client.page.findMany({
      where: { ...notDeleted, ...(term ? { OR: [{ title: { contains: term, mode: "insensitive" } }, { slug: { contains: term, mode: "insensitive" } }] } : {}) },
      orderBy: [{ kind: "asc" }, { position: "asc" }, { title: "asc" }],
    });
    return rows.map((row) => {
      const page = toDomain(row);
      return { id: page.id, slug: page.slug, kind: page.kind, status: page.status, position: page.position, updatedAt: page.updatedAt, title: page.draft.title, hasUnpublishedChanges: hasUnpublishedChanges(page) };
    });
  }

  async findById(id: string): Promise<Page | null> {
    const row = await this.client.page.findFirst({ where: { id, ...notDeleted } });
    return row ? toDomain(row) : null;
  }

  async findBySlug(slug: string): Promise<Page | null> {
    const row = await this.client.page.findFirst({ where: { slug, ...notDeleted } });
    return row ? toDomain(row) : null;
  }

  async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    return (await this.client.page.count({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) } })) > 0;
  }

  async create(page: Omit<Page, "id" | "updatedAt">, userId: string): Promise<Page> {
    const row = await this.client.page.create({
      data: {
        slug: page.slug,
        kind: page.kind,
        status: page.status,
        ...draftColumns(page.draft),
        published: (page.published as unknown as Prisma.InputJsonValue) ?? undefined,
        publishedAt: page.publishedAt,
        settings: page.settings as Prisma.InputJsonValue,
        position: page.position,
        createdBy: userId,
        updatedBy: userId,
      },
    });
    return toDomain(row);
  }

  async save(page: Page, userId: string): Promise<Page> {
    const row = await this.client.page.update({
      where: { id: page.id },
      data: {
        slug: page.slug,
        status: page.status,
        ...draftColumns(page.draft),
        published: (page.published as unknown as Prisma.InputJsonValue) ?? undefined,
        publishedAt: page.publishedAt,
        settings: page.settings as Prisma.InputJsonValue,
        position: page.position,
        updatedBy: userId,
      },
    });
    return toDomain(row);
  }

  async softDelete(id: string, userId: string): Promise<void> {
    const { status } = await this.client.page.findUniqueOrThrow({ where: { id }, select: { status: true } });
    await this.client.page.update({ where: { id }, data: { deletedAt: new Date(), updatedBy: userId, status: "archived", statusBeforeDeletion: status } });
  }

  async addVersion(pageId: string, content: PageContent, authorId: string | null, at: Date): Promise<PageVersion> {
    return toVersion(await this.client.pageVersion.create({ data: { pageId, content: content as unknown as Prisma.InputJsonValue, authorId, createdAt: at } }));
  }

  async listVersions(pageId: string): Promise<PageVersion[]> {
    const rows = await this.client.pageVersion.findMany({ where: { pageId }, orderBy: { createdAt: "desc" }, take: 50 });
    return rows.map(toVersion);
  }

  async findVersion(pageId: string, versionId: string): Promise<PageVersion | null> {
    const row = await this.client.pageVersion.findFirst({ where: { id: versionId, pageId } });
    return row ? toVersion(row) : null;
  }
}
