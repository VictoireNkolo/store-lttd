import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { ProductDirectory, ProductReference } from "../../ports/product-directory";

const select = {
  id: true,
  ref: true,
  slug: true,
  name: true,
  status: true,
  availability: true,
  variants: { where: { enabled: true }, select: { stock: true } },
  colors: { select: { mediaIds: true }, orderBy: { position: "asc" }, take: 1 },
} as const;

type Row = { id: string; ref: string; slug: string; name: string; status: string; availability: string; variants: { stock: number }[]; colors: { mediaIds: string[] }[] };

// Same rule as the storefront badge "Épuisé" (catalog application, product-display).
function isSoldOut(row: Pick<Row, "availability" | "variants">): boolean {
  return row.availability === "unavailable" || (row.availability === "available" && row.variants.every((variant) => variant.stock <= 0));
}

// The first image of the first color is the main image of a product (docs/commun/02).
function toReference(row: Row): ProductReference {
  return { id: row.id, ref: row.ref, slug: row.slug, name: row.name, imageId: row.colors[0]?.mediaIds[0] ?? null, published: row.status === "published", soldOut: isSoldOut(row) };
}

export class PrismaProductDirectory implements ProductDirectory {
  constructor(private readonly client: TransactionClient) {}

  async byIds(ids: readonly string[]): Promise<ProductReference[]> {
    if (ids.length === 0) return [];
    const rows = await this.client.product.findMany({ where: { id: { in: [...ids] }, deletedAt: null }, select });
    const byId = new Map(rows.map((row) => [row.id, toReference(row)]));
    return ids.flatMap((id) => (byId.has(id) ? [byId.get(id) as ProductReference] : []));
  }

  async listAll(): Promise<ProductReference[]> {
    const rows = await this.client.product.findMany({ where: { deletedAt: null }, select, orderBy: { name: "asc" } });
    return rows.map(toReference);
  }
}
