import { describe, expect, it } from "vitest";
import type { SitemapSource } from "../ports/sitemap-source";
import { buildRobots, buildSitemap } from "./site-files";

const source = (...entries: { path: string; lastModified: Date | null }[]): SitemapSource => ({ entries: async () => entries });

describe("sitemap [commun/05 §2]", () => {
  it("lists the fixed pages and the published contents of every source, each address once, in order", async () => {
    const urls = await buildSitemap([
      source({ path: "/store/produit/hoodie", lastModified: new Date("2026-12-01T10:00:00Z") }),
      source({ path: "/a-propos", lastModified: null }, { path: "/store", lastModified: new Date("2026-12-05T10:00:00Z") }),
    ]);
    expect(urls.map((url) => url.path)).toEqual(["/", "/a-propos", "/series", "/store", "/store/produit/hoodie"]);
    expect(urls.find((url) => url.path === "/store")?.lastModified).toEqual(new Date("2026-12-05T10:00:00Z"));
  });

  it("keeps the most recent modification date of an address given twice", async () => {
    const urls = await buildSitemap([source({ path: "/contact", lastModified: new Date("2026-01-01T00:00:00Z") }), source({ path: "/contact", lastModified: new Date("2026-06-01T00:00:00Z") })]);
    expect(urls.find((url) => url.path === "/contact")?.lastModified).toEqual(new Date("2026-06-01T00:00:00Z"));
  });

  it("never lists the administration, the cart or the API", async () => {
    const urls = await buildSitemap([]);
    expect(urls.filter((url) => ["/admin", "/panier", "/api"].some((prefix) => url.path.startsWith(prefix)))).toEqual([]);
  });
});

describe("robots.txt", () => {
  it("disallows the administration, the cart and the API, and announces the sitemap", () => {
    expect(buildRobots({ origin: "https://www.ltdd.cm", allowIndexing: true })).toEqual({
      rules: { userAgent: "*", allow: ["/"], disallow: ["/admin", "/panier", "/api/"] },
      sitemap: "https://www.ltdd.cm/sitemap.xml",
    });
  });

  it("disallows the whole site while the indexing is turned off", () => {
    expect(buildRobots({ origin: "https://www.ltdd.cm", allowIndexing: false })).toEqual({ rules: { userAgent: "*", disallow: ["/"] }, sitemap: null });
  });
});
