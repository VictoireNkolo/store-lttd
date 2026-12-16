import type { Award as AwardRow, AwardCategory as AwardCategoryRow, Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { sanitizeRichDoc } from "@/shared/kernel/rich-text";
import type { Award, AwardCategory, AwardInput } from "../../application/award";
import type { AwardRepository, AwardWithCategory } from "../../ports/award-repository";

const notDeleted = { deletedAt: null };

export function toAward(row: AwardRow): Award {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    event: row.event,
    organizer: row.organizer,
    categoryId: row.categoryId,
    year: row.year,
    month: row.month,
    location: row.location,
    laureate: row.laureate,
    presentation: sanitizeRichDoc(row.presentation),
    photoId: row.photoId,
    trophyPhotoId: row.trophyPhotoId,
    certificateId: row.certificateId,
    ceremonyPhotoIds: row.ceremonyPhotoIds,
    externalLink: row.externalLink,
    productIds: row.productIds,
    showOnHome: row.showOnHome,
    status: row.status === "archived" ? "hidden" : row.status,
    position: row.position,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    seoImageId: row.seoImageId,
    updatedAt: row.updatedAt,
  };
}

const toCategory = (row: AwardCategoryRow): AwardCategory => ({ id: row.id, name: row.name, status: row.status === "hidden" ? "hidden" : "published", position: row.position });

function toPrisma(input: AwardInput) {
  const { categoryId, presentation, ...rest } = input;
  return { ...rest, presentation: presentation as unknown as Prisma.InputJsonValue, category: categoryId ? { connect: { id: categoryId } } : { disconnect: true } };
}

export class PrismaAwardRepository implements AwardRepository {
  constructor(private readonly client: TransactionClient) {}

  async list(options: { search?: string } = {}): Promise<AwardWithCategory[]> {
    const term = options.search?.trim();
    const rows = await this.client.award.findMany({
      where: { ...notDeleted, ...(term ? { OR: [{ name: { contains: term, mode: "insensitive" } }, { event: { contains: term, mode: "insensitive" } }] } : {}) },
      include: { category: true },
      orderBy: [{ position: "asc" }, { year: "desc" }],
    });
    return rows.map((row) => ({ ...toAward(row), categoryName: row.category?.name ?? null }));
  }

  async findById(id: string): Promise<Award | null> {
    const row = await this.client.award.findFirst({ where: { id, ...notDeleted } });
    return row ? toAward(row) : null;
  }

  async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    return (await this.client.award.count({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) } })) > 0;
  }

  async save(id: string | null, input: AwardInput, userId: string): Promise<Award> {
    const data = toPrisma(input);
    if (id) return toAward(await this.client.award.update({ where: { id }, data: { ...data, updatedBy: userId } }));
    const last = await this.client.award.aggregate({ where: notDeleted, _max: { position: true } });
    const { category, ...scalars } = data;
    return toAward(await this.client.award.create({ data: { ...scalars, ...("connect" in category ? { category } : {}), position: (last._max.position ?? 0) + 1, createdBy: userId, updatedBy: userId } }));
  }

  async softDelete(id: string, userId: string): Promise<void> {
    await this.client.award.update({ where: { id }, data: { deletedAt: new Date(), updatedBy: userId } });
  }

  async reorder(orderedIds: string[]): Promise<void> {
    for (const [index, id] of orderedIds.entries()) await this.client.award.update({ where: { id }, data: { position: index + 1 } });
  }

  async categories() {
    const rows = await this.client.awardCategory.findMany({ orderBy: [{ position: "asc" }, { name: "asc" }], include: { _count: { select: { awards: { where: notDeleted } } } } });
    return rows.map((row) => ({ ...toCategory(row), awardCount: row._count.awards }));
  }

  async findCategory(id: string): Promise<AwardCategory | null> {
    const row = await this.client.awardCategory.findUnique({ where: { id } });
    return row ? toCategory(row) : null;
  }

  async saveCategory(id: string | null, input: { name: string; status: "published" | "hidden" }): Promise<AwardCategory> {
    if (id) return toCategory(await this.client.awardCategory.update({ where: { id }, data: input }));
    const last = await this.client.awardCategory.aggregate({ _max: { position: true } });
    return toCategory(await this.client.awardCategory.create({ data: { ...input, position: (last._max.position ?? 0) + 1 } }));
  }

  async deleteCategory(id: string): Promise<void> {
    await this.client.awardCategory.delete({ where: { id } });
  }

  async countAwardsOfCategory(id: string): Promise<{ total: number; trashed: number }> {
    const [total, trashed] = await Promise.all([this.client.award.count({ where: { categoryId: id } }), this.client.award.count({ where: { categoryId: id, deletedAt: { not: null } } })]);
    return { total, trashed };
  }
}
