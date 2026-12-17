import type { Media as PrismaMedia, Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { KIND_BY_MIME, PRIVATE_MEDIA_FOLDERS, isPrivateFolder, kindOf, type Media, type MediaFormat, type MediaKind } from "../../application/media";
import type { MediaReader, UsableMedia } from "../../ports/media-reader";
import { MEDIA_PAGE_SIZE, type MediaListFilter, type MediaPage, type MediaRepository } from "../../ports/media-repository";

const MIMES_BY_KIND = (kinds: readonly MediaKind[]) => Object.entries(KIND_BY_MIME).filter(([, candidate]) => kinds.includes(candidate)).map(([mime]) => mime);

export class PrismaMediaRepository implements MediaRepository, MediaReader {
  constructor(private readonly client: TransactionClient) {}

  async findById(id: string): Promise<Media | null> {
    const row = await this.client.media.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findForDeletion(id: string): Promise<Media | null> {
    await this.client.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ${id} FOR UPDATE`;
    return this.findById(id);
  }

  async findByIds(ids: string[]): Promise<Media[]> {
    const rows = await this.client.media.findMany({ where: { id: { in: ids } } });
    return rows.map(toDomain);
  }

  async list(filter: MediaListFilter): Promise<MediaPage> {
    // The library never lists a private folder, whatever the filter says.
    const where: Prisma.MediaWhereInput = {
      folder: filter.folder ? (isPrivateFolder(filter.folder) ? { in: [] } : filter.folder) : { notIn: [...PRIVATE_MEDIA_FOLDERS] },
      ...(filter.kind ? { mime: { in: MIMES_BY_KIND([filter.kind].flat()) } } : {}),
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

  async update(media: Media, actorId: string | null): Promise<void> {
    await this.client.media.update({ where: { id: media.id }, data: { ...toPrisma(media), updatedBy: actorId } });
  }

  async updateRevision(media: Media, expectedRevision: number, actorId: string | null): Promise<boolean> {
    const { count } = await this.client.media.updateMany({ where: { id: media.id, revision: expectedRevision }, data: { ...toPrisma(media), updatedBy: actorId } });
    return count === 1;
  }

  async delete(id: string): Promise<void> {
    await this.client.media.delete({ where: { id } });
  }

  async reserveForAttachment(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    // In the identifier order, so that two attachments locking the same media in one call cannot deadlock.
    await this.client.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ANY(${ids}) ORDER BY "id" FOR UPDATE`;
    await this.client.media.updateMany({ where: { id: { in: ids }, orphanedSince: { not: null } }, data: { orphanedSince: null } });
  }

  async usabilityOf(ids: string[]): Promise<UsableMedia[]> {
    const rows = await this.client.media.findMany({ where: { id: { in: ids } }, select: { id: true, alt: true, mime: true, folder: true } });
    return rows.map((row) => ({ id: row.id, hasAlt: row.alt.trim() !== "", kind: kindOf(row), private: isPrivateFolder(row.folder) }));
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
    crop: row.cropLeft !== null && row.cropTop !== null && row.cropWidth !== null && row.cropHeight !== null ? { left: row.cropLeft, top: row.cropTop, width: row.cropWidth, height: row.cropHeight } : null,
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
    cropLeft: media.crop?.left ?? null,
    cropTop: media.crop?.top ?? null,
    cropWidth: media.crop?.width ?? null,
    cropHeight: media.crop?.height ?? null,
    formats: media.formats as unknown as Prisma.InputJsonValue,
    createdAt: media.createdAt,
  };
}
