export type SitemapEntry = { path: string; lastModified: Date | null };

// Public port of the seo module, implemented by every module that owns public pages (catalog, content, campaigns):
// the published contents it contributes to `/sitemap.xml` (docs/back-office/07 §6).
export interface SitemapSource {
  entries(): Promise<SitemapEntry[]>;
}
