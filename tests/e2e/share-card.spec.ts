import { expect, test, type APIRequestContext } from "@playwright/test";
import { withTestDatabase } from "./support/content-db";
import { expectNoHorizontalScroll, logInAs } from "./support/admin";
import { firstPublishedProduct } from "./support/social";

test.describe("generated share card", () => {
  test("[FO-08.3] a product without a share image points to a generated 1200 x 630 PNG card, cached by version", async ({ request }) => {
    const product = await firstPublishedProduct();
    const html = await (await request.get(`/store/produit/${product.slug}`)).text();
    const cardPath = html.match(/content="[^"]*(\/partage\/produit\/[^"]+\?v=[0-9a-z]+)"/)?.[1] ?? "";
    expect(cardPath).toContain(`/partage/produit/${product.slug}?v=`);

    const card = await request.get(cardPath.replaceAll("&amp;", "&"));
    expect(card.status()).toBe(200);
    expect(card.headers()["content-type"]).toBe("image/png");
    expect(card.headers()["cache-control"]).toContain("immutable");
    const bytes = await card.body();
    expect(bytes.length).toBeGreaterThan(5_000);
    expect(bytes.readUInt32BE(16)).toBe(1200);
    expect(bytes.readUInt32BE(20)).toBe(630);

    expect((await request.get("/partage/produit/does-not-exist")).status()).toBe(404);

    // An arbitrary version is never cached for long: it is sent to the address of the current card.
    const stale = await request.get(`/partage/produit/${product.slug}?v=forged`, { maxRedirects: 0 });
    expect(stale.status()).toBe(307);
    expect(stale.headers().location).toBe(cardPath);
    expect(stale.headers()["cache-control"]).not.toContain("immutable");
    const unversioned = await request.get(`/partage/produit/${product.slug}`, { maxRedirects: 0 });
    expect(unversioned.status()).toBe(307);
  });

  test("[BO-07 §6] the SEO block of the product shows the card that will be shared", async ({ page }, testInfo) => {
    const product = await firstPublishedProduct();
    await logInAs(page, "admin", testInfo);
    await page.goto(`/admin/produits/${product.id}`);
    const preview = page.getByTestId("share-card-preview");
    await expect(preview).toBeVisible();
    await expect(preview.getByRole("img", { name: "Carte affichée lorsque le lien est partagé" })).toHaveAttribute("src", new RegExp(`/partage/produit/${product.slug}\\?v=`));
    await expect(preview).toContainText("générée à partir de la photo, du nom et du prix affiché");
    await expectNoHorizontalScroll(page);
  });
});

test.describe("generated share card of the other contents (decision of 17 Dec 2026)", () => {
  async function ogCard(request: APIRequestContext, path: string, segment: string): Promise<string> {
    const html = await (await request.get(path)).text();
    const cardPath = html.match(new RegExp(`property="og:image" content="[^"]*(/partage/${segment}/[^"]+\\?v=[0-9a-z]+)"`))?.[1] ?? "";
    expect(cardPath, `og:image of ${path}`).not.toBe("");
    return cardPath.replaceAll("&amp;", "&");
  }

  async function expectPngCard(request: APIRequestContext, cardPath: string): Promise<void> {
    const card = await request.get(cardPath);
    expect(card.status()).toBe(200);
    expect(card.headers()["content-type"]).toBe("image/png");
    // Versioned, but kept a day only: a slug can be given to another content later.
    expect(card.headers()["cache-control"]).toBe("public, max-age=86400");
    const bytes = await card.body();
    expect(bytes.readUInt32BE(16)).toBe(1200);
    expect(bytes.readUInt32BE(20)).toBe(630);
  }

  test("[FO-08.3] a series, a page and the running campaign without share image point to a generated, versioned 1200 x 630 card", async ({ request }) => {
    const { series, page } = await withTestDatabase(async (prisma) => ({
      series: await prisma.series.findFirstOrThrow({ where: { deletedAt: null, status: "published", seoImageId: null }, select: { slug: true } }),
      page: await prisma.page.findFirstOrThrow({ where: { deletedAt: null, status: "published", kind: "institutional", seoImageId: null }, select: { slug: true } }),
    }));

    const seriesCard = await ogCard(request, `/series/${series.slug}`, "serie");
    expect(seriesCard).toContain(`/partage/serie/${series.slug}?v=`);
    await expectPngCard(request, seriesCard);
    await expectPngCard(request, await ogCard(request, `/${page.slug}`, "page"));

    const campaign = await withTestDatabase((prisma) => prisma.campaign.findFirstOrThrow({ where: { slug: "soldes-fin-annee" }, select: { seoImageId: true } }));
    if (campaign.seoImageId === null) await expectPngCard(request, await ogCard(request, "/soldes", "soldes"));

    // Same hardening as the product card: a forged version is redirected, an unknown content or kind is a 404.
    const stale = await request.get(`/partage/serie/${series.slug}?v=forged`, { maxRedirects: 0 });
    expect(stale.status()).toBe(307);
    expect(stale.headers().location).toBe(seriesCard);
    expect((await request.get("/partage/serie/does-not-exist?v=x")).status()).toBe(404);
    expect((await request.get("/partage/inconnu/x?v=x")).status()).toBe(404);
    expect((await request.get("/partage/categorie/only-one-part?v=x")).status()).toBe(404);
  });
});
