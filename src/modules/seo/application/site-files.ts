import type { SitemapEntry, SitemapSource } from "../ports/sitemap-source";

// Pages that exist whatever the contents (docs/front-office/01).
const FIXED_PATHS = ["/", "/store", "/series"];

// Never indexed: the administration, the cart, the API (docs/commun/05 §2).
export const DISALLOWED_PATHS = ["/admin", "/panier", "/api/"];

export type SitemapUrl = { path: string; lastModified: Date | null };

// Published contents only, each address once; a content with its own `lastModified` keeps the most recent one.
export async function buildSitemap(sources: SitemapSource[]): Promise<SitemapUrl[]> {
  const contributed: SitemapEntry[][] = await Promise.all(sources.map((source) => source.entries()));
  const byPath = new Map<string, SitemapUrl>(FIXED_PATHS.map((path) => [path, { path, lastModified: null }]));
  for (const entry of contributed.flat()) {
    const known = byPath.get(entry.path);
    const latest = [known?.lastModified, entry.lastModified].filter((date): date is Date => Boolean(date)).sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
    byPath.set(entry.path, { path: entry.path, lastModified: latest });
  }
  return [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path));
}

export type RobotsRules = { rules: { userAgent: string; allow?: string[]; disallow: string[] }; sitemap: string | null };

// With the indexing turned off (pre-production) the whole site is disallowed and no sitemap is announced.
export function buildRobots(input: { origin: string; allowIndexing: boolean }): RobotsRules {
  if (!input.allowIndexing) return { rules: { userAgent: "*", disallow: ["/"] }, sitemap: null };
  return { rules: { userAgent: "*", allow: ["/"], disallow: DISALLOWED_PATHS }, sitemap: `${input.origin}/sitemap.xml` };
}
