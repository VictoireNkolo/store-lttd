import type { Partner as PartnerRow, PartnerCategory as PartnerCategoryRow } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { Partner, PartnerCategory, PartnerCategoryInput, PartnerInput } from "../../application/partner";
import type { PartnerFilter, PartnerListItem, PartnerRepository } from "../../ports/partner-repository";

const notDeleted = { deletedAt: null };

export function toPartner(row: PartnerRow): Partner {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    acronym: row.acronym,
    categoryId: row.categoryId,
    role: row.role,
    description: row.description,
    logoDarkId: row.logoDarkId,
    logoLightId: row.logoLightId,
    link: row.link,
    openInNewTab: row.openInNewTab,
    showOnHome: row.showOnHome,
    showOnPage: row.showOnPage,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    // The storefront never shows an archived partner: it reads as hidden.
    status: row.status === "archived" ? "hidden" : row.status,
    position: row.position,
    updatedAt: row.updatedAt,
  };
}

const toCategory = (row: PartnerCategoryRow): PartnerCategory => ({ id: row.id, slug: row.slug, name: row.name, position: row.position });

export class PrismaPartnerRepository implements PartnerRepository {
  constructor(private readonly client: TransactionClient) {}

  async list(filter: PartnerFilter): Promise<PartnerListItem[]> {
    const term = filter.search?.trim();
    const rows = await this.client.partner.findMany({
      where: { ...notDeleted, categoryId: filter.categoryId, ...(term ? { name: { contains: term, mode: "insensitive" } } : {}) },
      include: { category: true },
      orderBy: [{ position: "asc" }, { name: "asc" }],
    });
    return rows.map((row) => ({ ...toPartner(row), categoryName: row.category.name, categorySlug: row.category.slug }));
  }

  async findById(id: string): Promise<Partner | null> {
    const row = await this.client.partner.findFirst({ where: { id, ...notDeleted } });
    return row ? toPartner(row) : null;
  }

  async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    return (await this.client.partner.count({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) } })) > 0;
  }

  async save(id: string | null, input: PartnerInput, userId: string): Promise<Partner> {
    if (id) return toPartner(await this.client.partner.update({ where: { id }, data: { ...input, updatedBy: userId } }));
    const last = await this.client.partner.aggregate({ where: notDeleted, _max: { position: true } });
    return toPartner(await this.client.partner.create({ data: { ...input, position: (last._max.position ?? 0) + 1, createdBy: userId, updatedBy: userId } }));
  }

  async softDelete(id: string, userId: string): Promise<void> {
    await this.client.partner.update({ where: { id }, data: { deletedAt: new Date(), updatedBy: userId } });
  }

  async reorder(orderedIds: string[]): Promise<void> {
    for (const [index, id] of orderedIds.entries()) await this.client.partner.update({ where: { id }, data: { position: index + 1 } });
  }

  async categories() {
    const rows = await this.client.partnerCategory.findMany({ orderBy: [{ position: "asc" }, { name: "asc" }], include: { _count: { select: { partners: { where: notDeleted } } } } });
    return rows.map((row) => ({ ...toCategory(row), partnerCount: row._count.partners }));
  }

  async findCategory(id: string): Promise<PartnerCategory | null> {
    const row = await this.client.partnerCategory.findUnique({ where: { id } });
    return row ? toCategory(row) : null;
  }

  async categorySlugTaken(slug: string, exceptId?: string): Promise<boolean> {
    return (await this.client.partnerCategory.count({ where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) } })) > 0;
  }

  async saveCategory(id: string | null, input: PartnerCategoryInput): Promise<PartnerCategory> {
    if (id) return toCategory(await this.client.partnerCategory.update({ where: { id }, data: input }));
    const last = await this.client.partnerCategory.aggregate({ _max: { position: true } });
    return toCategory(await this.client.partnerCategory.create({ data: { ...input, position: (last._max.position ?? 0) + 1 } }));
  }

  async deleteCategory(id: string): Promise<void> {
    await this.client.partnerCategory.delete({ where: { id } });
  }

  async countPartnersOfCategory(id: string): Promise<{ total: number; trashed: number }> {
    const [total, trashed] = await Promise.all([this.client.partner.count({ where: { categoryId: id } }), this.client.partner.count({ where: { categoryId: id, deletedAt: { not: null } } })]);
    return { total, trashed };
  }
}
