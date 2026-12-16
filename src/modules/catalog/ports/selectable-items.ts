// Products and variants that the admin of another module can pick (campaign selection, exclusions, fixed
// prices). Every product that is not deleted, whatever its status: a campaign can be prepared before publishing.
export type SelectableProduct = { id: string; ref: string; name: string };
export type SelectableVariant = { id: string; productId: string; sku: string; label: string };

export type CatalogItemKind = "categories" | "brands" | "series" | "products" | "variants";

export interface SelectableCatalogItems {
  // The identifiers among `ids` that still exist, alive or in the trash (only a purge or a variant deletion removes
  // one): a form opened before such a deletion must not store a dead identifier again.
  existingIds(kind: CatalogItemKind, ids: readonly string[]): Promise<string[]>;
  selectableProducts(): Promise<SelectableProduct[]>;
  selectableVariants(): Promise<SelectableVariant[]>;
}
