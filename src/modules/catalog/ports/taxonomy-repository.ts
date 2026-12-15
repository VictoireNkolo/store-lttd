import type { PublicLocation } from "@/modules/seo/ports/slug-redirects";
import type { AttributeInput, BrandInput, CategoryInput, CategoryTypeInput, ColorInput, SeriesInput, SizeChartInput, TaxonomyEntity } from "../application/taxonomy";

export type StoredCategory = { id: string; typeId: string; parentId: string | null; name: string; slug: string };

export type Usage = {
  categoriesOfType: number;
  childrenOfCategory: number;
  productsOfCategory: number;
  seriesOfBrand: number;
  productsOfBrand: number;
  productsOfSeries: number;
  colorUsage: number;
  sizeChartUsage: number;
};

export type LocatedItem = { id: string; location: PublicLocation };

export interface TaxonomyRepository {
  // Public addresses of an item: its own, or those of every category of a category type.
  locations(entity: "categoryType" | "category" | "brand" | "series", id: string): Promise<LocatedItem[]>;
  // Uniqueness: slug or code within its scope (a category slug is unique within its type).
  identifierTaken(entity: TaxonomyEntity, identifier: string, scope: { typeId?: string; exceptId?: string }): Promise<boolean>;
  findCategory(id: string): Promise<StoredCategory | null>;
  findBrand(id: string): Promise<{ id: string; isPrimary: boolean; name: string } | null>;
  exists(entity: TaxonomyEntity, id: string): Promise<boolean>;
  usage(entity: TaxonomyEntity, id: string): Promise<Partial<Usage>>;
  // The editable fields of an item as stored, for the "before" of the journal (null if it does not exist).
  snapshot(entity: TaxonomyEntity, id: string): Promise<Record<string, unknown> | null>;

  saveCategoryType(id: string | null, input: CategoryTypeInput, actorId: string): Promise<string>;
  saveCategory(id: string | null, input: CategoryInput, actorId: string): Promise<string>;
  saveBrand(id: string | null, input: BrandInput, actorId: string): Promise<string>;
  saveSeries(id: string | null, input: SeriesInput, actorId: string): Promise<string>;
  saveColor(id: string | null, input: ColorInput): Promise<string>;
  saveSizeChart(id: string | null, input: SizeChartInput): Promise<string>;
  saveAttribute(id: string | null, input: AttributeInput): Promise<string>;

  // Moves every product of a category to another one (a product already in the target keeps one link); returns the moved products.
  reassignProducts(fromCategoryId: string, toCategoryId: string): Promise<string[]>;

  // Soft delete (trash) for administrable contents, hard delete for referentials.
  delete(entity: TaxonomyEntity, id: string, actorId: string): Promise<void>;
  reorder(entity: TaxonomyEntity, orderedIds: string[]): Promise<void>;
}
