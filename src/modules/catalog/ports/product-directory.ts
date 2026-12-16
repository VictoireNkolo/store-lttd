export type ProductReference = {
  id: string;
  ref: string;
  slug: string;
  name: string;
  // Main image of the product (identifier of the media module), if any.
  imageId: string | null;
  published: boolean;
  // No stock left on any enabled variant, or marked unavailable: the product cannot be ordered (publications warn about it).
  soldOut: boolean;
};

// Public port of the catalog for the modules that point at products (ambassadors, rewards): they store product
// identifiers only and read what they need to display through this port. Prices come from the campaigns module.
export interface ProductDirectory {
  // Unknown identifiers are left out; unpublished products are returned too (`published` tells).
  byIds(ids: readonly string[]): Promise<ProductReference[]>;
  // Every product, by name: the choice list of the admin.
  listAll(): Promise<ProductReference[]>;
}
