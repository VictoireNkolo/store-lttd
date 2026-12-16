import type { Award, AwardCategory, AwardInput } from "../application/award";

export type AwardWithCategory = Award & { categoryName: string | null };

export interface AwardRepository {
  // Every award that is not deleted, by position.
  list(options?: { search?: string }): Promise<AwardWithCategory[]>;
  findById(id: string): Promise<Award | null>;
  // Deleted awards keep their slug in the database, so they count as taken.
  slugTaken(slug: string, exceptId?: string): Promise<boolean>;
  save(id: string | null, input: AwardInput, userId: string): Promise<Award>;
  softDelete(id: string, userId: string): Promise<void>;
  reorder(orderedIds: string[]): Promise<void>;

  categories(): Promise<(AwardCategory & { awardCount: number })[]>;
  findCategory(id: string): Promise<AwardCategory | null>;
  saveCategory(id: string | null, input: { name: string; status: "published" | "hidden" }): Promise<AwardCategory>;
  deleteCategory(id: string): Promise<void>;
  // Every award of the category, the ones in the trash included (they keep pointing at it until purged).
  countAwardsOfCategory(id: string): Promise<{ total: number; trashed: number }>;
}
