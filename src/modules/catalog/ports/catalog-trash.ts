import type { PublicationCandidate, RequiredType } from "../application/publication-check";

export type TrashKind = "product" | "series" | "category" | "brand" | "categoryType";

export type TrashedItem = {
  kind: TrashKind;
  id: string;
  name: string;
  // Reference, brand or type: a short hint to tell two items with the same name apart.
  detail: string | null;
  deletedAt: Date;
};

// Why an item cannot come back from the trash yet: something it depends on is itself in the trash.
export type RestoreBlock = { code: "typeInTrash" | "parentInTrash" | "brandInTrash" | "seriesInTrash" | "categoryInTrash"; name: string };

// The trash of the catalog (BO-03.4): logical deletion with `deletedAt`, restoration, and the dependencies that
// keep an item in the trash. The purge after 30 days is the `TrashSource` of the same module.
export interface CatalogTrash {
  list(): Promise<TrashedItem[]>;
  // Null when the item is not in the trash (unknown, or alive).
  find(kind: TrashKind, id: string): Promise<TrashedItem | null>;
  restoreBlocks(kind: TrashKind, id: string): Promise<RestoreBlock[]>;
  // `asHidden`: a published product that cannot be published any more comes back hidden.
  restore(kind: TrashKind, id: string, actorId: string, options?: { asHidden?: boolean }): Promise<void>;
  // What the publication check needs for a trashed product, and the category types that are required today.
  productForPublication(productId: string): Promise<{ status: string; candidate: PublicationCandidate } | null>;
  requiredTypes(): Promise<RequiredType[]>;
  // Products only: the other kinds go through the taxonomy administration, which checks their dependencies.
  trashProduct(productId: string, actorId: string): Promise<void>;
}
