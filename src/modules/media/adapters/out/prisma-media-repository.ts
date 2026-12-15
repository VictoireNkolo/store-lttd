import type { Media as PrismaMedia, Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { KIND_BY_MIME, type Media, type MediaFormat, type MediaKind } from "../../application/media";
import type { MediaReader, UsableMedia } from "../../ports/media-reader";
import { MEDIA_PAGE_SIZE, type MediaListFilter, type MediaPage, type MediaRepository } from "../../ports/media-repository";

const MIMES_BY_KIND = (kind: MediaKind) => Object.entries(KIND_BY_MIME).filter(([, candidate]) => candidate === kind).map(([mime]) => mime);

export class PrismaMediaRepository implements MediaRepository, MediaReader {
  constructor(private readonly client: TransactionClient) {}

  async findById(id: string): Promise<Media | null> {
    const row = await this.client.media.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByIds(ids: string[]): Promise<Media[]> {
    const rows = await this.client.media.findMany({ where: { id: { in: ids } } });
    return rows.map(toDomain);
  }

  async list(filter: MediaListFilter): Promise<MediaPage> {
    const where: Prisma.MediaWhereInput = {
      ...(filter.folder ? { folder: filter.folder } : {}),
      ...(filter.kind ? { mime: { in: MIMES_BY_KIND(filter.kind) } } : {}),
      ...(filter.search
        ? { OR: [{ originalName: { contains: filter.search, mode: "insensitive" } }, { alt: { contains: filter.search, mode: "insensitive" } }] }
        : {}),
    };
    const [total, rows] = await Promise.all([
      this.client.media.count({ where }),
      this.client.media.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip: (filter.page - 1) * MEDIA_PAGE_SIZE,
        take: MEDIA_PAGE_SIZE,
      }),
    ]);
    return { items: rows.map(toDomain), total, page: filter.page, pageCount: Math.max(1, Math.ceil(total / MEDIA_PAGE_SIZE)) };
  }

  async insert(media: Media, actorId: string | null): Promise<void> {
    await this.client.media.create({ data: { ...toPrisma(media), createdBy: actorId, updatedBy: actorId } });
  }

  async update(media: Media, actorId: string): Promise<void> {
    await this.client.media.update({ where: { id: media.id }, data: { ...toPrisma(media), updatedBy: actorId } });
  }

  async delete(id: string): Promise<void> {
    await this.client.media.delete({ where: { id } });
  }

  async listIdsCreatedBefore(cutoff: Date, afterId: string | null, limit: number): Promise<string[]> {
    const rows = await this.client.media.findMany({
      where: { createdAt: { lt: cutoff }, ...(afterId ? { id: { gt: afterId } } : {}) },
      orderBy: { id: "asc" },
      take: limit,
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  async usabilityOf(ids: string[]): Promise<UsableMedia[]> {
    const rows = await this.client.media.findMany({ where: { id: { in: ids } }, select: { id: true, alt: true } });
    return rows.map((row) => ({ id: row.id, hasAlt: row.alt.trim() !== "" }));
  }
}

function toDomain(row: PrismaMedia): Media {
  return {
    id: row.id,
    revision: row.revision,
    originalName: row.originalName,
    folder: row.folder,
    mime: row.mime,
    sizeKb: row.sizeKb,
    width: row.width,
    height: row.height,
    alt: row.alt,
    focal: { x: row.focalX, y: row.focalY },
    formats: row.formats as MediaFormat[],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toPrisma(media: Media) {
  return {
    id: media.id,
    revision: media.revision,
    originalName: media.originalName,
    folder: media.folder,
    mime: media.mime,
    sizeKb: media.sizeKb,
    width: media.width,
    height: media.height,
    alt: media.alt,
    focalX: media.focal.x,
    focalY: media.focal.y,
    formats: media.formats as unknown as Prisma.InputJsonValue,
    createdAt: media.createdAt,
  };
}
