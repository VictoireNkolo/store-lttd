import type { Ambassador as AmbassadorRow, Prisma } from "@prisma/client";
import { z } from "zod";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { Ambassador, AmbassadorInput } from "../../application/ambassador";
import type { AmbassadorRepository } from "../../ports/ambassador-repository";

const notDeleted = { deletedAt: null };

const videosSchema = z.array(z.object({ url: z.string(), caption: z.string().default("") })).catch([]);
const campaignsSchema = z.array(z.object({ title: z.string().default(""), text: z.string().default(""), period: z.string().default("") })).catch([]);

export function toAmbassador(row: AmbassadorRow): Ambassador {
  return {
    id: row.id,
    name: row.name,
    nickname: row.nickname,
    slug: row.slug,
    profile: row.profile,
    portraitId: row.portraitId,
    bio: row.bio,
    instagram: row.instagram,
    tiktok: row.tiktok,
    otherLinks: row.otherLinks,
    lookCaption: row.lookCaption,
    galleryIds: row.galleryIds,
    videos: videosSchema.parse(row.videos),
    productIds: row.productIds,
    campaigns: campaignsSchema.parse(row.campaigns),
    consentDate: row.consentDate,
    consentEndDate: row.consentEndDate,
    consentDocumentId: row.consentDocumentId,
    showOnHome: row.showOnHome,
    status: row.status === "archived" ? "hidden" : row.status,
    position: row.position,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    seoImageId: row.seoImageId,
    updatedAt: row.updatedAt,
  };
}

function toPrisma(input: AmbassadorInput) {
  return { ...input, videos: input.videos as unknown as Prisma.InputJsonValue, campaigns: input.campaigns as unknown as Prisma.InputJsonValue };
}

export class PrismaAmbassadorRepository implements AmbassadorRepository {
  constructor(private readonly client: TransactionClient) {}

  async list(options: { search?: string } = {}): Promise<Ambassador[]> {
    const term = options.search?.trim();
    const rows = await this.client.ambassador.findMany({
      where: { ...notDeleted, ...(term ? { OR: [{ name: { contains: term, mode: "insensitive" } }, { nickname: { contains: term, mode: "insensitive" } }] } : {}) },
      orderBy: [{ position: "asc" }, { name: "asc" }],
    });
    return rows.map(toAmbassador);
  }

  async findById(id: string): Promise<Ambassador | null> {
    const row = await this.client.ambassador.findFirst({ where: { id, ...notDeleted } });
    return row ? toAmbassador(row) : null;
  }

  async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    return (await this.client.ambassador.count({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) } })) > 0;
  }

  async save(id: string | null, input: AmbassadorInput, userId: string): Promise<Ambassador> {
    if (id) return toAmbassador(await this.client.ambassador.update({ where: { id }, data: { ...toPrisma(input), updatedBy: userId } }));
    const last = await this.client.ambassador.aggregate({ where: notDeleted, _max: { position: true } });
    return toAmbassador(await this.client.ambassador.create({ data: { ...toPrisma(input), position: (last._max.position ?? 0) + 1, createdBy: userId, updatedBy: userId } }));
  }

  async softDelete(id: string, userId: string): Promise<void> {
    await this.client.ambassador.update({ where: { id }, data: { deletedAt: new Date(), updatedBy: userId } });
  }

  async consentDocuments() {
    const rows = await this.client.ambassador.findMany({ where: { consentDocumentId: { not: null } }, select: { id: true, name: true, consentDocumentId: true, deletedAt: true } });
    return rows.flatMap((row) => (row.consentDocumentId ? [{ ambassadorId: row.id, name: row.name, documentId: row.consentDocumentId, inTrash: row.deletedAt !== null }] : []));
  }

  async reorder(orderedIds: string[]): Promise<void> {
    for (const [index, id] of orderedIds.entries()) await this.client.ambassador.update({ where: { id }, data: { position: index + 1 } });
  }
}
