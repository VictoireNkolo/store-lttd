import { expect, test, type APIRequestContext } from "@playwright/test";
import { uniqueSlug, withTestDatabase } from "./support/content-db";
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

  test("[FO-08.3] no card for what the storefront does not show: hidden or trashed series, category or brand, draft page, scheduled or ended campaign", async ({ request }, testInfo) => {
    const slug = (prefix: string) => uniqueSlug(prefix, testInfo.project.name);
    const period = (startsAt: string, endsAt: string) => ({ startsAt: new Date(startsAt), endsAt: new Date(endsAt) });
    const keys = await withTestDatabase(async (prisma) => {
      const brand = await prisma.brand.create({ data: { name: "Marque masquée", slug: slug("marque-masquee"), status: "hidden" } });
      const liveBrand = await prisma.brand.findFirstOrThrow({ where: { deletedAt: null, status: "published" }, select: { id: true } });
      const hiddenSeries = await prisma.series.create({ data: { brandId: liveBrand.id, name: "Série masquée", slug: slug("serie-masquee"), status: "hidden" } });
      const trashedSeries = await prisma.series.create({ data: { brandId: liveBrand.id, name: "Série supprimée", slug: slug("serie-supprimee"), deletedAt: new Date() } });
      const type = await prisma.categoryType.findFirstOrThrow({ select: { id: true, slug: true } });
      const hiddenCategory = await prisma.category.create({ data: { typeId: type.id, name: "Catégorie masquée", slug: slug("cat-masquee"), status: "hidden" } });
      const trashedCategory = await prisma.category.create({ data: { typeId: type.id, name: "Catégorie supprimée", slug: slug("cat-supprimee"), deletedAt: new Date() } });
      const draft = await prisma.page.create({ data: { slug: slug("brouillon"), kind: "institutional", status: "draft", title: "Brouillon", lead: "", blocks: [] } });
      const percentage = { discountType: "percentage" as const, value: 10, scope: "all" as const };
      const scheduled = await prisma.campaign.create({ data: { name: "Programmée", slug: slug("programmee"), ...percentage, ...period("2030-01-01T00:00:00Z", "2030-01-10T00:00:00Z") } });
      const ended = await prisma.campaign.create({ data: { name: "Terminée", slug: slug("terminee"), ...percentage, ...period("2020-01-01T00:00:00Z", "2020-01-10T00:00:00Z") } });
      return [
        `marque/${brand.slug}`,
        `serie/${hiddenSeries.slug}`,
        `serie/${trashedSeries.slug}`,
        `categorie/${type.slug}/${hiddenCategory.slug}`,
        `categorie/${type.slug}/${trashedCategory.slug}`,
        `page/${draft.slug}`,
        `soldes/${scheduled.slug}`,
        `soldes/${ended.slug}`,
      ];
    });

    for (const key of keys) expect((await request.get(`/partage/${key}?v=x`)).status(), key).toBe(404);
  });

  test("[BO-07 §6] the SEO block of a published page shows the card that will be shared (decision of 17 Dec 2026)", async ({ page }, testInfo) => {
    const published = await withTestDatabase((prisma) => prisma.page.findFirstOrThrow({ where: { deletedAt: null, status: "published", kind: "institutional", seoImageId: null }, select: { id: true, slug: true } }));
    await logInAs(page, "admin", testInfo);
    await page.goto(`/admin/pages/${published.id}`);

    const preview = page.getByTestId("share-card-preview");
    await expect(preview.getByRole("img", { name: "Carte affichée lorsque le lien est partagé" })).toHaveAttribute("src", new RegExp(`/partage/page/${published.slug}\\?v=`));
    await expect(preview).toContainText("générée à partir du nom et du visuel publiés");
    await expectNoHorizontalScroll(page);
  });
});
