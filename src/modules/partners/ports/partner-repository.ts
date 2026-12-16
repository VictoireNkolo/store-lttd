import type { Partner, PartnerCategory, PartnerCategoryInput, PartnerInput } from "../application/partner";

export type PartnerFilter = { search?: string; categoryId?: string };
export type PartnerListItem = Partner & { categoryName: string; categorySlug: string };

export interface PartnerRepository {
  list(filter: PartnerFilter): Promise<PartnerListItem[]>;
  findById(id: string): Promise<Partner | null>;
  // Deleted partners keep their slug in the database, so they count as taken.
  slugTaken(slug: string, exceptId?: string): Promise<boolean>;
  save(id: string | null, input: PartnerInput, userId: string): Promise<Partner>;
  softDelete(id: string, userId: string): Promise<void>;
  // Positions follow the order of the identifiers.
  reorder(orderedIds: string[]): Promise<void>;

  categories(): Promise<(PartnerCategory & { partnerCount: number })[]>;
  findCategory(id: string): Promise<PartnerCategory | null>;
  categorySlugTaken(slug: string, exceptId?: string): Promise<boolean>;
  saveCategory(id: string | null, input: PartnerCategoryInput): Promise<PartnerCategory>;
  deleteCategory(id: string): Promise<void>;
  // Every partner of the category, the ones in the trash included (they keep pointing at it until purged).
  countPartnersOfCategory(id: string): Promise<{ total: number; trashed: number }>;
}
