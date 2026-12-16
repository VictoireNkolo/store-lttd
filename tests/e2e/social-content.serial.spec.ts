import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { uniqueSlug } from "./support/content-db";
import { createDraftPostFor, createIdleCampaign, deleteCampaign, deletePostsByTitle, firstPublishedProduct, publishedPageOf, withSoldOutProduct } from "./support/social";

// They change the stock of a product and create contents that other specs could list: they run alone.
test.describe("publications from the sheets and sold-out alerts", () => {
  test("[BO-08.3] « Publier sur les réseaux » opens a publication prefilled from the product, the campaign and the page", async ({ page }, testInfo) => {
    const product = await firstPublishedProduct();
    const slug = uniqueSlug("e2e-pub", testInfo.project.name);
    const campaignName = `Campagne ${slug}`;
    const campaignId = await createIdleCampaign(campaignName, slug);
    const disabledId = await createIdleCampaign(`Désactivée ${slug}`, `off-${slug}`, false);
    const deliveryPage = await publishedPageOf("livraison-retours");
    try {
      await logInAs(page, "admin", testInfo);

      for (const [sheet, name, contentType] of [
        [`/admin/produits/${product.id}`, product.name, "product"],
        [`/admin/soldes/${campaignId}`, campaignName, "campaign"],
        [`/admin/pages/${deliveryPage.id}`, deliveryPage.title, "page"],
      ] as const) {
        await page.goto(sheet);
        await whenInteractive(page.getByRole("link", { name: "Publier sur les réseaux" }));
        await page.getByRole("link", { name: "Publier sur les réseaux" }).click();
        await expect(page).toHaveURL(/\/admin\/reseaux\?onglet=publications&/);
        const creation = page.locator("details[open]").filter({ hasText: "Nouvelle publication" });
        await expect(creation.getByLabel("Titre interne")).toHaveValue(name);
        await expect(creation.getByLabel("Texte commun")).toHaveValue(/\{lien\}/);
        await expect(creation.locator('input[name="contentType"]')).toHaveValue(contentType);
        await expectNoHorizontalScroll(page);
      }

      // A campaign that is switched off has nothing to announce: no button.
      await page.goto(`/admin/soldes/${disabledId}`);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(`Désactivée ${slug}`);
      await expect(page.getByRole("link", { name: "Publier sur les réseaux" })).toHaveCount(0);
    } finally {
      await deleteCampaign(campaignId);
      await deleteCampaign(disabledId);
    }
  });

  test("[BO-08.3] a publication still to make whose product is sold out shows an alert, and the dashboard counts it", async ({ page }, testInfo) => {
    const product = await firstPublishedProduct();
    const title = uniqueSlug("e2e-soldout", testInfo.project.name);
    await createDraftPostFor(product.id, title);
    try {
      await logInAs(page, "admin", testInfo);

      await page.goto("/admin/reseaux?onglet=publications");
      await expect(page.locator("[data-post]").filter({ hasText: title })).not.toContainText("épuisé");

      await withSoldOutProduct(product.id, async () => {
        await page.goto("/admin/reseaux?onglet=publications");
        const post = page.locator("[data-post]").filter({ hasText: title });
        await expect(post).toContainText("Alerte : le produit lié est épuisé");
        await post.locator("summary").click();
        await expect(post.getByRole("alert")).toContainText("Vérifiez avant de publier");

        await page.goto("/admin");
        await expect(page.getByText(/publication\(s\) sociale\(s\) dont le produit est épuisé|publications? sociales? dont le produit est épuisé/)).toBeVisible();
      });
    } finally {
      await deletePostsByTitle(title);
    }
  });
});
