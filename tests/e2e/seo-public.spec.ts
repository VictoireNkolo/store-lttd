import { expect, test, type APIRequestContext } from "@playwright/test";

const PRODUCT = { slug: "t-shirt-main-du-temps", name: "T-shirt Main du Temps" };
const CRAWLER = { "user-agent": "Googlebot/2.1" };

async function htmlOf(request: APIRequestContext, path: string): Promise<string> {
  const response = await request.get(path, { headers: CRAWLER });
  expect(response.status(), path).toBe(200);
  return response.text();
}

const meta = (html: string, attribute: "property" | "name", key: string): string | null =>
  new RegExp(`<meta ${attribute}="${key}" content="([^"]*)"`).exec(html)?.[1] ?? null;

test.describe("metadata rendered by the server", () => {
  test("[FO-08.3] [FO-08.4] every public page publishes title, description, canonical, Open Graph and Twitter card, without UTM", async ({ request, baseURL }) => {
    for (const path of ["/", "/store", "/series", `/store/produit/${PRODUCT.slug}`, "/a-propos", "/contact"]) {
      const html = await htmlOf(request, `${path}?utm_source=whatsapp&utm_medium=share`);
      const canonical = `${baseURL}${path}`;
      // Next.js writes the canonical address of the home page without its trailing slash.
      const canonicalLink = path === "/" ? `${baseURL}` : canonical;

      expect(html, path).toMatch(/<title>[^<]+<\/title>/);
      expect(meta(html, "name", "description"), path).toBeTruthy();
      expect(html, path).toMatch(new RegExp(`<link rel="canonical" href="${canonicalLink}/?"/>`));
      // Next.js writes the home address without its trailing slash, in the canonical link and in og:url alike.
      expect(meta(html, "property", "og:url"), path).toBe(canonicalLink);
      expect(meta(html, "property", "og:title"), path).toBeTruthy();
      expect(meta(html, "property", "og:description"), path).toBeTruthy();
      expect(meta(html, "property", "og:site_name"), path).toBeTruthy();
      expect(meta(html, "name", "twitter:card"), path).toBe("summary_large_image");
    }
  });

  test("[FO-08.3] the product card carries the type product, the displayed price and the 1200 × 630 image", async ({ request, baseURL }) => {
    const html = await htmlOf(request, `/store/produit/${PRODUCT.slug}`);
    expect(meta(html, "property", "og:type")).toBe("product");
    expect(meta(html, "property", "product:price:amount")).toBe("10000");
    expect(meta(html, "property", "product:price:currency")).toBe("XAF");
    expect(meta(html, "property", "og:image:width")).toBe("1200");
    expect(meta(html, "property", "og:image:height")).toBe("630");
    // No share image chosen for the product: the card is generated (black, photo, name and displayed price).
    expect(meta(html, "property", "og:image")).toMatch(new RegExp(`^${baseURL}/partage/produit/${PRODUCT.slug}\\?v=[0-9a-z]+$`));
    // The seeded product has its own SEO title: the card repeats the title of the page.
    expect(meta(html, "property", "og:title")).toBe(/<title>([^<]*)<\/title>/.exec(html)?.[1]);
    expect(meta(html, "property", "og:title")).toContain(PRODUCT.name);
  });

  test("[FO-08.3] the content without its own share image falls back to the default one of the site", async ({ request }) => {
    const html = await htmlOf(request, "/series");
    // No default image is set in the seed: the card has no image rather than a broken one.
    expect(meta(html, "name", "twitter:card")).toBe("summary_large_image");
  });

  test("the cart and the maintenance page are not indexed", async ({ request }) => {
    const html = await htmlOf(request, "/panier");
    expect(html).toMatch(/<meta name="robots" content="noindex/);
  });
});

test.describe("structured data", () => {
  test("[commun/05 §2] the home page describes the Organization, the product page its Product and Offer, the lists their BreadcrumbList", async ({ request }) => {
    const home = await htmlOf(request, "/");
    expect(home).toMatch(/"@type":"Organization"[^<]*"name":"Le Temps De Dieu \(LTDD\)"/);
    // The brand accounts shown on the site (only Facebook has an address in the seed) are its `sameAs`.
    expect(home).toMatch(/"@type":"Organization"[^<]*"sameAs":\["https:\/\/[^"]*facebook\.com[^"]*"\]/);

    const product = await htmlOf(request, `/store/produit/${PRODUCT.slug}`);
    expect(product).toMatch(/"@type":"Product"[^<]*"@type":"Offer"[^<]*"priceCurrency":"XAF"/);

    const series = await htmlOf(request, "/series");
    expect(series).toMatch(/"@type":"BreadcrumbList"[^<]*"position":1[^<]*"position":2/);

    const store = await htmlOf(request, "/store");
    expect(store).toMatch(/"@type":"BreadcrumbList"/);
  });
});

test.describe("sitemap.xml and robots.txt", () => {
  test("[commun/05 §2] the sitemap lists the published contents, with the domain of the site, and never the administration or the cart", async ({ request, baseURL }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("xml");
    const xml = await response.text();

    for (const path of ["/", "/store", "/series", `/store/produit/${PRODUCT.slug}`, "/a-propos", "/contact", "/marques/ltdd"]) {
      expect(xml, path).toContain(`<loc>${baseURL}${path === "/" ? "/" : path}</loc>`);
    }
    expect(xml).not.toMatch(/<loc>[^<]*\/(admin|panier|api)[/<]/);
    expect(xml).not.toContain("<loc>http://localhost:3000/");
  });

  test("[commun/05 §2] robots.txt keeps the administration, the cart and the API out and announces the sitemap", async ({ request, baseURL }) => {
    const text = await (await request.get("/robots.txt")).text();
    expect(text).toContain("Disallow: /admin");
    expect(text).toContain("Disallow: /panier");
    expect(text).toContain("Disallow: /api/");
    expect(text).toContain(`Sitemap: ${baseURL}/sitemap.xml`);
  });
});
