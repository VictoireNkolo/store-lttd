import type { CatalogTrash, RestoreBlock, TrashedItem, TrashKind } from "../ports/catalog-trash";
import type { RequiredType } from "../application/publication-check";
import type { InMemoryCatalogLookup, InMemoryProductRepository } from "./in-memory-catalog";

type Entry = TrashedItem & { blocks: RestoreBlock[] };

// Trash of the tests: products are those of the in-memory repository; other kinds are given by the test.
export class InMemoryCatalogTrash implements CatalogTrash {
  private readonly entries: Entry[] = [];

  constructor(
    private readonly products: InMemoryProductRepository,
    private readonly lookup: InMemoryCatalogLookup,
    private readonly now: () => Date = () => new Date("2026-12-15T10:00:00Z"),
  ) {}

  givenTrashed(kind: TrashKind, id: string, name: string, blocks: RestoreBlock[] = []): void {
    this.entries.push({ kind, id, name, detail: null, deletedAt: this.now(), blocks });
  }

  has(kind: TrashKind, id: string): boolean {
    return this.entries.some((entry) => entry.kind === kind && entry.id === id) || (kind === "product" && Boolean(this.products.products.get(id)?.deleted));
  }

  async list(): Promise<TrashedItem[]> {
    const products = [...this.products.products.values()].filter((product) => product.deleted).map((product) => ({ kind: "product" as const, id: product.id, name: product.name, detail: product.ref, deletedAt: this.now() }));
    return [...products, ...this.entries.map(({ blocks: _blocks, ...item }) => item)];
  }

  async find(kind: TrashKind, id: string): Promise<TrashedItem | null> {
    return (await this.list()).find((item) => item.kind === kind && item.id === id) ?? null;
  }

  async restoreBlocks(kind: TrashKind, id: string): Promise<RestoreBlock[]> {
    return this.entries.find((entry) => entry.kind === kind && entry.id === id)?.blocks ?? [];
  }

  requiredTypeList: RequiredType[] = [];

  async productForPublication(productId: string) {
    const product = this.products.products.get(productId);
    if (!product) return null;
    const lookup = await this.lookup.categoriesByIds(product.categoryIds);
    return { status: product.status, candidate: { imageCount: product.imageCount, basePrice: product.basePrice, categoryTypeIds: [...new Set(lookup.map((category) => category.typeId))], variants: product.variants } };
  }

  async requiredTypes(): Promise<RequiredType[]> {
    return this.requiredTypeList;
  }

  async restore(kind: TrashKind, id: string, _actorId: string, options: { asHidden?: boolean } = {}): Promise<void> {
    if (kind === "product") this.products.given(id, { deleted: false, ...(options.asHidden ? { status: "hidden" as const } : {}) });
    const index = this.entries.findIndex((entry) => entry.kind === kind && entry.id === id);
    if (index >= 0) this.entries.splice(index, 1);
  }

  async trashProduct(productId: string): Promise<void> {
    this.products.given(productId, { deleted: true });
  }
}
