import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { parseContactSettings, parseModuleOptions } from "../../application/page";
import type { PublishedPage, PublishedPages } from "../../ports/published-pages";
import { toDomain } from "./prisma-page-repository";

// The storefront only ever sees the published content of a published page (draft edits stay private).
export class PrismaPublishedPages implements PublishedPages {
  constructor(private readonly client: TransactionClient) {}

  async bySlug(slug: string): Promise<PublishedPage | null> {
    const row = await this.client.page.findFirst({ where: { slug, status: "published", deletedAt: null } });
    if (!row) return null;
    const page = toDomain(row);
    if (!page.published) return null;
    return { slug: page.slug, kind: page.kind, ...page.published, updatedAt: page.publishedAt ?? page.updatedAt };
  }

  async contactSettings() {
    const row = await this.client.page.findFirst({ where: { slug: "contact", deletedAt: null }, select: { settings: true } });
    return parseContactSettings(row?.settings);
  }

  async moduleOptions(slug: string) {
    const row = await this.client.page.findFirst({ where: { slug, deletedAt: null }, select: { settings: true } });
    return parseModuleOptions(row?.settings);
  }

  async links(): Promise<{ slug: string; title: string }[]> {
    const rows = await this.client.page.findMany({ where: { status: "published", deletedAt: null }, orderBy: [{ position: "asc" }, { title: "asc" }] });
    return rows.map(toDomain).flatMap((page) => (page.published ? [{ slug: page.slug, title: page.published.title }] : []));
  }
}
