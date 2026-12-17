import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { expectFitsViewport, logInAs, whenInteractive } from "./support/admin";
import { fcfaText } from "./support/commerce";
import { uniqueSlug, withTestDatabase } from "./support/content-db";

// Signed previews extended to campaigns, home slides and banners (decision of 17 Dec 2026, same mechanism as BO-03.5).

async function openPreview(page: Page, context: BrowserContext, link: ReturnType<Page["getByRole"]>): Promise<Page> {
  const [preview] = await Promise.all([context.waitForEvent("page"), (await whenInteractive(link)).click()]);
  await preview.waitForLoadState();
  return preview;
}

async function expectPrivate(page: Page, url: string): Promise<void> {
  const response = await page.request.get(url);
  expect(response.headers()["x-robots-tag"]).toContain("noindex");
  expect(response.headers()["cache-control"]).toContain("no-store");
}

test.describe("signed previews of campaigns, slides and banners", () => {
  test("[BO-03.5] a disabled, scheduled campaign previews its page with the server prices of its period, nothing orderable, and the link is signed", async ({ page, context }, testInfo) => {
    // About fifteen pages, signed links checked one by one: more than the default 30 s on a loaded machine.
    test.setTimeout(90_000);
    const suffix = uniqueSlug("apercu-campagne", testInfo.project.name);
    const name = `Campagne ${suffix}`;
    const product = await withTestDatabase((prisma) => prisma.product.findFirstOrThrow({ where: { deletedAt: null, status: "published" }, select: { id: true, name: true, basePrice: true } }));
    const campaign = await withTestDatabase((prisma) =>
      prisma.campaign.create({
        data: { name, slug: suffix, discountType: "percentage", value: 20, scope: "products", enabled: false, priority: 50, badgeLabel: "-20 %", startsAt: new Date("2030-03-01T09:00:00Z"), endsAt: new Date("2030-03-08T09:00:00Z"), targets: { create: [{ targetId: product.id }] } },
      }),
    );
    await logInAs(page, "admin", testInfo);

    await page.goto(`/admin/soldes?q=${encodeURIComponent(name)}`);
    const row = page.getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });
    const preview = await openPreview(page, context, row.getByRole("link", { name: /^Aperçu/ }));

    await expect(preview).toHaveURL(/\/apercu\/campagne\/.+/);
    await expect(preview.getByTestId("preview-banner")).toContainText("Aperçu non publié");
    await expect(preview.getByRole("heading", { level: 1, name })).toBeVisible();
    const products = preview.getByTestId("preview-products");
    await expect(products).toHaveAttribute("inert", "");
    const card = products.getByRole("article").filter({ hasText: product.name });
    await expect(card.locator("s")).toHaveText(fcfaText(product.basePrice));
    await expect(card.getByText(fcfaText(Math.round((product.basePrice * 80) / 10_000) * 100)).first()).toBeVisible();
    await expect(card.getByText("-20 %").first()).toBeVisible();
    await expectFitsViewport(preview);
    await expectPrivate(page, preview.url());

    // The sheet has the same button; the campaign stays disabled and absent from the storefront.
    await page.goto(`/admin/soldes/${campaign.id}`);
    await expect(page.getByRole("link", { name: /^Aperçu/ })).toBeVisible();
    expect(await withTestDatabase((prisma) => prisma.campaign.findUniqueOrThrow({ where: { id: campaign.id } }))).toMatchObject({ enabled: false });
    expect((await page.request.get(`/soldes/${suffix}`)).status()).toBe(404);

    // A forged link, and a campaign link opened as a home preview, show nothing.
    const token = preview.url().split("/apercu/campagne/")[1] ?? "";
    await preview.goto("/apercu/campagne/forged.token");
    await expect(preview.getByTestId("preview-expired")).toContainText("Ce lien d'aperçu a expiré");
    await preview.goto(`/apercu/accueil/${token}`);
    await expect(preview.getByTestId("preview-expired")).toBeVisible();

    // A token signed for a product or a page opens neither preview.
    const anyProduct = await withTestDatabase((prisma) => prisma.product.findFirstOrThrow({ where: { deletedAt: null }, select: { id: true } }));
    const anyPage = await withTestDatabase((prisma) => prisma.page.findFirstOrThrow({ where: { deletedAt: null }, select: { id: true } }));
    await preview.goto(`/admin/produits/${anyProduct.id}/apercu`);
    const productToken = preview.url().split("/apercu/produit/")[1] ?? "";
    await preview.goto(`/admin/pages/${anyPage.id}/apercu`);
    const pageToken = preview.url().split("/apercu/page/")[1] ?? "";
    expect(productToken).not.toBe("");
    expect(pageToken).not.toBe("");
    for (const other of [productToken, pageToken]) {
      for (const target of ["campagne", "accueil"]) {
        await preview.goto(`/apercu/${target}/${other}`);
        await expect(preview.getByTestId("preview-expired")).toBeVisible();
      }
    }
  });

  test("[BO-03.5] a hidden slide and a hidden banner preview the storefront section rendered with them", async ({ page, context }, testInfo) => {
    const suffix = uniqueSlug("apercu-accueil", testInfo.project.name);
    const slideTitle = `Slide ${suffix}`;
    const slideText = `Texte du slide ${suffix}`;
    const bannerName = `Bannière ${suffix}`;
    const bannerTitle = `Titre ${suffix}`;
    await withTestDatabase(async (prisma) => {
      await prisma.heroSlide.create({ data: { title: slideTitle, text: slideText, status: "hidden", position: 999 } });
      await prisma.banner.create({ data: { placement: "store", name: bannerName, title: bannerTitle, text: "Texte de la bannière", status: "hidden", position: 999 } });
    });
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/accueil?onglet=slides");
    await (await whenInteractive(page.locator("summary", { hasText: slideTitle }))).click();
    const slidePreview = await openPreview(page, context, page.getByRole("link", { name: `Aperçu : ${slideTitle}` }));
    await expect(slidePreview).toHaveURL(/\/apercu\/accueil\/.+/);
    await expect(slidePreview.getByTestId("preview-banner")).toBeVisible();
    // The hero shows the text of its active slide under the motto.
    await expect(slidePreview.getByText(slideText).first()).toBeVisible();
    await expectFitsViewport(slidePreview);
    await expectPrivate(page, slidePreview.url());

    await page.goto("/admin/accueil?onglet=bannieres");
    await (await whenInteractive(page.locator("summary", { hasText: bannerName }))).click();
    const bannerPreview = await openPreview(page, context, page.getByRole("link", { name: `Aperçu : ${bannerName}` }));
    await expect(bannerPreview.getByTestId("preview-banner")).toBeVisible();
    await expect(bannerPreview.getByRole("heading", { name: bannerTitle })).toBeVisible();
    await expectFitsViewport(bannerPreview);

    // Still hidden on the storefront.
    await page.goto("/store");
    await expect(page.getByRole("heading", { name: bannerTitle })).toHaveCount(0);
  });

  test("[BO-02.1] the preview links check the read right of their module on the server", async ({ page }, testInfo) => {
    const ids = await withTestDatabase(async (prisma) => ({
      campaign: (await prisma.campaign.findFirstOrThrow({ select: { id: true } })).id,
      slide: (await prisma.heroSlide.findFirstOrThrow({ select: { id: true } })).id,
    }));
    await logInAs(page, "orders", testInfo);

    expect((await page.goto(`/admin/soldes/${ids.campaign}/apercu`))?.status()).toBe(403);
    expect((await page.goto(`/admin/accueil/apercu/slide/${ids.slide}`))?.status()).toBe(403);
  });
});
