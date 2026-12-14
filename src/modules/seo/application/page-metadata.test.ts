import { describe, expect, it } from "vitest";
import { resolvePageMetadata, truncateAtWord } from "./page-metadata";

const DEFAULT_SETTINGS = {
  defaultTitle: "Le Temps De Dieu (LTDD) · Streetwear camerounais",
  titleTemplate: "%s | LTDD",
  defaultDescription: "Streetwear camerounais, commande sur WhatsApp.",
  allowIndexing: true,
};
const site = { origin: "https://www.ltdd.cm", siteName: "Le Temps De Dieu (LTDD)", defaults: DEFAULT_SETTINGS, defaultImageUrl: "/medias/default/og.webp" };

describe("page metadata [FO-08.3] [FO-08.4]", () => {
  it("applies the title template to the name of the content when it has no SEO title", () => {
    const metadata = resolvePageMetadata(site, { path: "/series/capsule", name: "Capsule" });
    expect(metadata.title).toBe("Capsule | LTDD");
  });

  it("keeps the SEO title of the content as it is", () => {
    const metadata = resolvePageMetadata(site, { path: "/series/capsule", name: "Capsule", seoTitle: "Capsule, la série" });
    expect(metadata.title).toBe("Capsule, la série");
  });

  it("uses the default title for a page without a name (home)", () => {
    expect(resolvePageMetadata(site, { path: "/" }).title).toBe(site.defaults.defaultTitle);
  });

  it("falls back from the SEO description to the short description, then to the default one", () => {
    expect(resolvePageMetadata(site, { path: "/a", name: "A", seoDescription: "Propre" , fallbackDescription: "Courte" }).description).toBe("Propre");
    expect(resolvePageMetadata(site, { path: "/a", name: "A", fallbackDescription: "Courte" }).description).toBe("Courte");
    expect(resolvePageMetadata(site, { path: "/a", name: "A" }).description).toBe(site.defaults.defaultDescription);
  });

  it("cuts a generated title and description at a word, never an own SEO text", () => {
    const long = "mot ".repeat(60).trim();
    const generated = resolvePageMetadata(site, { path: "/a", name: long, fallbackDescription: long });
    expect(generated.title.length).toBeLessThanOrEqual(60);
    expect(generated.description.length).toBeLessThanOrEqual(160);
    expect(generated.description.endsWith("…")).toBe(true);
  });

  it("chooses the share image: the content's own, then its fallback, then the default of the site", () => {
    expect(resolvePageMetadata(site, { path: "/a", name: "A", imageUrl: "/medias/a/og.webp", fallbackImageUrl: "/medias/b/og.webp" }).imageUrl).toBe("https://www.ltdd.cm/medias/a/og.webp");
    expect(resolvePageMetadata(site, { path: "/a", name: "A", fallbackImageUrl: "/medias/b/og.webp" }).imageUrl).toBe("https://www.ltdd.cm/medias/b/og.webp");
    expect(resolvePageMetadata(site, { path: "/a", name: "A" }).imageUrl).toBe("https://www.ltdd.cm/medias/default/og.webp");
    expect(resolvePageMetadata({ ...site, defaultImageUrl: null }, { path: "/a", name: "A" }).imageUrl).toBeNull();
  });

  it("builds the canonical address from the path only, never from the query string (no UTM)", () => {
    const metadata = resolvePageMetadata(site, { path: "/store/produit/hoodie?utm_source=whatsapp#top", name: "Hoodie" });
    expect(metadata.canonicalUrl).toBe("https://www.ltdd.cm/store/produit/hoodie");
  });

  it("keeps the root address as the canonical of the home page", () => {
    expect(resolvePageMetadata(site, { path: "/" }).canonicalUrl).toBe("https://www.ltdd.cm/");
  });

  it("sends noindex on every page when the indexing is turned off, and on the pages that ask for it", () => {
    const closed = { ...site, defaults: { ...site.defaults, allowIndexing: false } };
    expect(resolvePageMetadata(closed, { path: "/a", name: "A" }).noIndex).toBe(true);
    expect(resolvePageMetadata(site, { path: "/a", name: "A" }).noIndex).toBe(false);
    expect(resolvePageMetadata(site, { path: "/panier", name: "Panier", noIndex: true }).noIndex).toBe(true);
  });

  it("describes a product with the open graph type product", () => {
    expect(resolvePageMetadata(site, { path: "/store/produit/a", name: "A", type: "product" }).type).toBe("product");
    expect(resolvePageMetadata(site, { path: "/a", name: "A" }).type).toBe("website");
  });
});

describe("truncateAtWord", () => {
  it("leaves a short text alone and cuts a long one at the last whole word", () => {
    expect(truncateAtWord("court", 10)).toBe("court");
    expect(truncateAtWord("un deux trois quatre", 12)).toBe("un deux…");
  });
});
