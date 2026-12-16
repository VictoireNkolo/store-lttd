import type { ProductDirectory, ProductReference } from "../ports/product-directory";

export class InMemoryProductDirectory implements ProductDirectory {
  constructor(readonly products: ProductReference[] = []) {}

  async byIds(ids: readonly string[]): Promise<ProductReference[]> {
    return ids.flatMap((id) => this.products.filter((product) => product.id === id));
  }

  async listAll(): Promise<ProductReference[]> {
    return this.products;
  }
}

export function product(id: string, overrides: Partial<ProductReference> = {}): ProductReference {
  return { id, ref: `LTDD-${id}`, slug: `produit-${id}`, name: `Produit ${id}`, imageId: null, published: true, soldOut: false, ...overrides };
}
