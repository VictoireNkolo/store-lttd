import { expect, test } from "@playwright/test";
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
