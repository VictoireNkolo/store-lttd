import { Prisma } from "@prisma/client";
import type { SitemapEntry, SitemapSource } from "@/modules/seo/ports/sitemap-source";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

const HOME_PAGE_SLUG = "accueil";

// Published pages, system and module pages included (their addresses are the slugs); drafts never appear.
export class PrismaPageSitemapSource implements SitemapSource {
  constructor(private readonly client: TransactionClient) {}

  async entries(): Promise<SitemapEntry[]> {
    const rows = await this.client.page.findMany({
      where: { status: "published", deletedAt: null, published: { not: Prisma.DbNull } },
      select: { slug: true, publishedAt: true, updatedAt: true },
    });
    return rows.map((row) => ({ path: row.slug === HOME_PAGE_SLUG ? "/" : `/${row.slug}`, lastModified: row.publishedAt ?? row.updatedAt }));
  }
}
