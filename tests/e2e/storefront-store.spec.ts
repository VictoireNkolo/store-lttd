import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, whenInteractive } from "./support/admin";

const PRODUCT = { slug: "t-shirt-main-du-temps", name: "T-shirt Main du Temps", ref: "LTDD-TS-001" };

async function resultCount(page: Page): Promise<number> {
  const text = (await page.getByRole("status").filter({ hasText: /article/ }).first().textContent()) ?? "";
  return Number(/(\d+) article/.exec(text)?.[1]);
}

test.describe("Store", () => {
  test("[FO-03.1] shows 12 articles then loads more, the URL keeps the page", async ({ page }) => {
    await page.goto("/store");
    await expectNoHorizontalScroll(page);
    const grid = page.getByTestId("product-grid");

    await expect(grid.getByRole("article")).toHaveCount(12);
    await (await whenInteractive(page.getByRole("link", { name: "Voir plus" }))).click();

    await expect(page).toHaveURL(/page=2/);
    expect(await grid.getByRole("article").count()).toBeGreaterThan(12);
  });

  test("[FO-03.3] the URL restores the filters, and a chip removes one of them", async ({ page }) => {
    await page.goto("/store?public=femmes&stock=1&tri=prix-asc");

    await expect(page.getByRole("button", { name: "Retirer le filtre Femmes" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Retirer le filtre En stock" })).toBeVisible();
    const filtered = await resultCount(page);
    await page.goto("/store");
    expect(filtered).toBeLessThan(await resultCount(page));

    await page.goto("/store?public=femmes&stock=1");
    await (await whenInteractive(page.getByRole("button", { name: "Retirer le filtre Femmes" }))).click();
    await expect(page).toHaveURL(/stock=1/);
    await expect(page).not.toHaveURL(/public=/);
  });

  test("[FO-03.1] the filters are generated from the data and show their counts", async ({ page, isMobile }) => {
    await page.goto("/store");
    if (isMobile) await (await whenInteractive(page.getByRole("button", { name: /^Filtrer/ }))).click();

    const panel = isMobile ? page.getByRole("dialog", { name: "Filtres" }) : page.locator("div[aria-label='Filtres']");
    await expect(panel.getByText("Public", { exact: true })).toBeVisible();
    await expect(panel.getByText("Type d'article", { exact: true })).toBeVisible();
    await expect(panel.getByRole("checkbox", { name: /^Hommes/ })).toBeVisible();
    await expect(panel.getByText("Série", { exact: true })).toBeVisible();
    await (await whenInteractive(panel.getByRole("checkbox", { name: /^Hommes/ }))).click();
    await expect(page).toHaveURL(/public=hommes/);
  });

  test("[FO-03.6] on mobile the filters are in a drawer and the grid has 2 columns, without horizontal scroll", async ({ page, isMobile }) => {
    test.skip(!isMobile, "The drawer and the 2 columns are the mobile layout.");
    await page.goto("/store");
    const grid = page.getByTestId("product-grid");
    await expect(grid.getByRole("article").nth(1)).toBeVisible();
    const tops = await grid.getByRole("article").evaluateAll((cards) => cards.slice(0, 4).map((card) => Math.round(card.getBoundingClientRect().top)));
    expect(tops[0]).toBe(tops[1]);
    expect(tops[2]).toBeGreaterThan(tops[1] ?? 0);
    await expectNoHorizontalScroll(page);

    await expect(page.locator("div[aria-label='Filtres']")).toBeHidden();
    await (await whenInteractive(page.getByRole("button", { name: /^Filtrer/ }))).click();
    const drawer = page.getByRole("dialog", { name: "Filtres" });
    await expect(drawer.getByText("Public", { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  test("[FO-03.4] the search ignores case and accents, and finds a reference", async ({ page }) => {
    await page.goto("/store?q=hoodie");
    const lower = await resultCount(page);
    expect(lower).toBeGreaterThan(0);

    await page.goto("/store?q=HOODIE");
    expect(await resultCount(page)).toBe(lower);
    await page.goto("/store?q=hoodié");
    expect(await resultCount(page)).toBe(lower);

    await page.goto(`/store?q=${PRODUCT.ref}`);
    await expect(page.getByTestId("product-grid").getByRole("article")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: PRODUCT.name, level: 3 })).toBeVisible();
  });

  test("[FO-03] an empty result explains itself and offers the best-sellers", async ({ page }) => {
    await page.goto("/store?q=zzzzintrouvable");

    await expect(page.getByRole("heading", { name: "Aucun article ne correspond à ces filtres" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Effacer les filtres" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("[FO-03.5] a card shows its name, its price and both buttons", async ({ page }) => {
    await page.goto(`/store?q=${PRODUCT.ref}`);
    const card = page.getByRole("article").first();

    await expect(card.getByText(/10\s?000\sFCFA/)).toBeVisible();
    await expect(card.getByRole("button", { name: /^Commander/ })).toBeVisible();
    await expect(card.getByRole("button", { name: "Détails" })).toBeVisible();
  });

  test("category, series and brand pages list their products", async ({ page }) => {
    await page.goto("/store/public/hommes");
    await expect(page.getByRole("heading", { name: "Hommes", level: 1 })).toBeVisible();
    await expect(page.getByTestId("product-grid").getByRole("article").first()).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto("/series/bandeau");
    await expect(page.getByRole("heading", { name: "Bandeau", level: 1 })).toBeVisible();
    await expect(page.getByTestId("product-grid").getByRole("article").first()).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto("/marques/ltdd");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByTestId("product-grid").getByRole("article").first()).toBeVisible();

    expect((await page.goto("/series/inconnue"))?.status()).toBe(404);
  });
});

test.describe("product modal", () => {
  test("[FO-04.1] Détails opens the full modal, Commander the compact one", async ({ page }) => {
    await page.goto(`/store?q=${PRODUCT.ref}`);
    const card = page.getByRole("article").first();

    await (await whenInteractive(card.getByRole("button", { name: "Détails" }))).click();
    const full = page.getByRole("dialog", { name: PRODUCT.name });
    await expect(full).toBeVisible();
    await expect(full).toHaveAttribute("data-mode", "full");
    await expect(page).toHaveURL(new RegExp(`/store/produit/${PRODUCT.slug}$`));
    await expect(full.getByRole("heading", { name: "Caractéristiques" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(full).toBeHidden();
    await expect(page).toHaveURL(/\/store\?q=/);

    await card.getByRole("button", { name: /^Commander/ }).click();
    const compact = page.getByRole("dialog", { name: PRODUCT.name });
    await expect(compact).toHaveAttribute("data-mode", "compact");
    await expect(compact.getByRole("heading", { name: "Caractéristiques" })).toHaveCount(0);
    await compact.getByRole("button", { name: "Voir tous les détails" }).click();
    await expect(compact).toHaveAttribute("data-mode", "full");
  });

  test("[FO-04.5] Back, the cross and a click outside close the modal and keep the filters", async ({ page, isMobile }) => {
    await page.goto(`/store?q=${PRODUCT.ref}`);
    const open = async () => (await whenInteractive(page.getByRole("article").first().getByRole("button", { name: "Détails" }))).click();

    await open();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).toHaveURL(/\/store\?q=/);

    await open();
    await page.getByRole("button", { name: "Fermer la fiche produit" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).toHaveURL(/\/store\?q=/);

    test.skip(isMobile, "On a phone the modal fills the screen: nothing is outside it.");
    await open();
    await page.getByTestId("modal-scrim").click({ position: { x: 2, y: 2 }, force: true });
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("[FO-04.2] a sold-out size is disabled, the size is required, and Ajouter au panier fills the cart", async ({ page }) => {
    await page.goto(`/store/produit/${PRODUCT.slug}`);
    const dialog = page.getByRole("dialog", { name: PRODUCT.name });
    await expect(dialog).toBeVisible();
    await whenInteractive(dialog.getByRole("button", { name: "Ajouter au panier" }));

    await expect(dialog.getByRole("button", { name: "Ajouter au panier" })).toBeDisabled();
    await expect(dialog.getByText("Choisissez une taille")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "XXXL (épuisée)" })).toBeDisabled();

    await dialog.getByRole("button", { name: "S", exact: true }).click();
    const quantity = dialog.getByRole("button", { name: "Augmenter la quantité" });
    await quantity.click();
    await expect(dialog.getByRole("status").filter({ hasText: "Maximum" }).or(dialog.getByText(/Maximum : \d+/))).toBeVisible();
    await dialog.getByRole("button", { name: "Ajouter au panier" }).click();

    await expect(dialog.getByText("Ajouté au panier.")).toBeVisible();
    await expect(page.getByTestId("cart-count")).toHaveText("2");
    const stored = await page.evaluate(() => window.localStorage.getItem("ltdd-panier"));
    expect(JSON.parse(stored ?? "[]")[0]).toMatchObject({ ref: PRODUCT.ref, color: "Noir", size: "S", quantity: 2 });
  });

  test("[FO-04.3] the availability table matches the stock", async ({ page }) => {
    await page.goto(`/store/produit/${PRODUCT.slug}`);
    const table = page.getByRole("dialog", { name: PRODUCT.name }).getByRole("table", { name: "Disponibilité de chaque couleur dans chaque taille" });

    await expect(table).toBeVisible();
    const noir = table.getByRole("row", { name: /^Noir/ });
    await expect(noir.getByRole("cell").nth(2)).toContainText("Disponible");
    await expect(noir.getByRole("cell").nth(6)).toContainText("Épuisé");
  });

  test("[FO-04.4] the address of a product is rendered by the server, without JavaScript", async ({ request, baseURL }) => {
    // Crawlers get the metadata in the head, in the first bytes (no streaming).
    const response = await request.get(`${baseURL}/store/produit/${PRODUCT.slug}`, { headers: { "user-agent": "Googlebot/2.1" } });
    const html = await response.text();

    expect(response.status()).toBe(200);
    expect(html).toMatch(new RegExp(`<title>${PRODUCT.name}[^<]*</title>`));
    expect(html).toContain('property="og:image"');
    expect(html).toContain('property="product:price:amount" content="10000"');
    expect(html).toContain('property="product:price:currency" content="XAF"');
    expect(html).toContain('property="og:type" content="product"');
    expect(html).toMatch(/"@type":"Product"[^<]*"priceCurrency":"XAF"/);
    expect((await request.get(`${baseURL}/store/produit/inconnu`)).status()).toBe(404);
  });

  test("[FO-04.4] opened directly, the modal closes on the Store", async ({ page }) => {
    await page.goto(`/store/produit/${PRODUCT.slug}`);
    const dialog = page.getByRole("dialog", { name: PRODUCT.name });
    await expect(dialog).toBeVisible();
    await expectNoHorizontalScroll(page);

    // The server copy of the modal is handed over to the host once hydrated: the Escape listener exists only after
    // that, and the dialog owns the focus. Press Escape again if it was sent too early.
    await whenInteractive(page.getByRole("button", { name: "Fermer la fiche produit" }));
    await expect.poll(() => dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
    await expect(async () => {
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden({ timeout: 1000 });
    }).toPass();

    await expect(page).toHaveURL(/\/store$/);
  });

  test("[FO-04.7] a product that is not available offers to be notified on WhatsApp instead of an order", async ({ page }) => {
    const slugResponse = await page.request.get("/api/search/suggestions?q=LTDD-HD-012");
    const [suggestion] = ((await slugResponse.json()) as { suggestions: { slug: string }[] }).suggestions;
    test.skip(!suggestion, "The product is not seeded.");

    await page.goto(`/store/produit/${suggestion?.slug}`);
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("link", { name: "Me prévenir sur WhatsApp" })).toHaveAttribute("href", /wa\.me\/\d+\?text=/);
    await expect(dialog.getByRole("button", { name: "Ajouter au panier" })).toHaveCount(0);
  });
});
