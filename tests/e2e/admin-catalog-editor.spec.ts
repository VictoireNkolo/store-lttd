import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { categoriesOfProduct, E2E_SIZE_CHART_PREFIX, fixedPricesOf, givenCategoryWithProduct, givenEditableProduct, productOf, variantsOf } from "./support/catalog-fixtures";
import { uniqueSuffix } from "./support/db";

test.describe("media uploads", () => {
  test("[BO-07.6] a body over the size limit is refused with 413 before anything is stored", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const origin = new URL(page.url()).origin;
    const oversized = Buffer.alloc(6 * 1024 * 1024, 1);

    const response = await page.request.post("/api/media", { headers: { Origin: origin }, multipart: { file: { name: "big.png", mimeType: "image/png", buffer: oversized }, folder: "products", alt: "Trop grand" } });

    expect(response.status()).toBe(413);
    expect(await response.json()).toMatchObject({ code: "MEDIA_TOO_LARGE" });
  });
});

test.describe("catalog editor: product and variants", () => {
  test("[BO-05 §6] [BO-05 §7] rich description, own low-stock threshold and live displayed price reach the storefront", async ({ page }, testInfo) => {
    const suffix = uniqueSuffix(testInfo.project.name);
    const product = await givenEditableProduct(suffix);
    await logInAs(page, "admin", testInfo);

    await page.goto(`/admin/produits/${product.id}`);
    const live = page.getByTestId("live-display-price");
    await expect(live).toContainText(/\d[\d\s]*FCFA/);
    await (await whenInteractive(page.getByLabel("Prix de référence (FCFA)"))).fill("20000");
    await expect(live).toContainText(/20[\s]000\sFCFA|Campagne/);

    // Tiptap mounts after hydration and takes the focus only once it is ready: typing earlier is lost.
    const editor = page.locator(".ProseMirror").first();
    await expect(editor).toHaveAttribute("contenteditable", "true");
    await editor.click();
    await page.keyboard.type(`Coton épais ${suffix}`);
    await expect(editor).toContainText(`Coton épais ${suffix}`);
    await (await whenInteractive(page.getByLabel("Seuil « Dernières pièces » de ce produit"))).fill("6");
    const productForm = page.locator("form").filter({ has: page.getByLabel("Prix de référence (FCFA)") });
    await (await whenInteractive(productForm.getByRole("button", { name: "Enregistrer" }))).click();
    await expect(productForm.getByText("Enregistré.", { exact: true })).toBeVisible();
    expect(await productOf(product.id)).toMatchObject({ lowStockThreshold: 6, description: { type: "doc" } });
    await expectNoHorizontalScroll(page);

    await page.goto(`/store/produit/${product.slug}`);
    const modal = page.getByRole("dialog", { name: product.name });
    await expect(modal.getByText(`Coton épais ${suffix}`)).toBeVisible();
    await expect(modal.getByTestId("availability")).toHaveText("Dernières pièces");
    await expectNoHorizontalScroll(page);
  });

  test("[BO-05 §7] the SKU and the specific price of a variant are edited, and an unordered combination is deleted", async ({ page }, testInfo) => {
    const suffix = uniqueSuffix(testInfo.project.name);
    const product = await givenEditableProduct(suffix);
    await logInAs(page, "admin", testInfo);

    await page.goto(`/admin/produits/${product.id}`);
    // Opened with the keyboard: the grid above still settles its layout after hydration at 390 px.
    const panel = await whenInteractive(page.locator("summary", { hasText: "SKU et prix par variante" }));
    await panel.focus();
    await page.keyboard.press("Enter");
    const medium = page.getByRole("listitem", { name: /· M$/ });
    await medium.getByLabel("SKU").fill(`LTDD-E2E-${suffix.toUpperCase().replace(/[^A-Z0-9]/g, "")}-MOYEN`);
    await medium.getByLabel("Prix spécifique (FCFA)").fill("15000");
    await (await whenInteractive(medium.getByRole("button", { name: "Enregistrer" }))).click();
    await expect(page.getByRole("status").filter({ hasText: "Enregistré." })).toBeVisible();

    const small = page.getByRole("listitem", { name: /· S$/ });
    await (await whenInteractive(small.getByRole("button", { name: /Supprimer la combinaison/ }))).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer la combinaison" }).click();

    await expect.poll(async () => (await variantsOf(product.id)).map((variant) => variant.size)).toEqual(["M"]);
    expect((await variantsOf(product.id))[0]).toMatchObject({ price: 15_000, sku: expect.stringMatching(/-MOYEN$/) });
    await expectNoHorizontalScroll(page);
  });

  test("[BO-06.1] a fixed price is typed for one variant in the sales form", async ({ page }, testInfo) => {
    const suffix = uniqueSuffix(testInfo.project.name);
    const product = await givenEditableProduct(suffix);
    const name = `Flash E2E variantes ${suffix}`;
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/soldes/nouveau");
    await page.getByRole("textbox", { name: "Nom", exact: true }).fill(name);
    await (await whenInteractive(page.getByLabel("Mode de remise"))).selectOption("fixedPrice");
    await page.getByText(`Prix par variante de ${product.name}`).click();
    const variantField = page.getByLabel(new RegExp(`${product.name} · .* · M \\(`));
    await variantField.fill("7500");
    await page.getByLabel("Début (heure de Douala)").fill("2030-01-10T10:00");
    await page.getByLabel("Fin (heure de Douala)").fill("2030-01-12T10:00");
    await (await whenInteractive(page.getByRole("button", { name: "Enregistrer" }))).click();

    await expect(page).toHaveURL(/\/admin\/soldes\/[a-z0-9]+\?cree=1/);
    const medium = product.variants.find((variant) => variant.size === "M");
    expect(await fixedPricesOf(name)).toEqual({ [medium?.id ?? ""]: 7_500 });
    await expectNoHorizontalScroll(page);
  });
});

test.describe("catalog editor: referentials and categories", () => {
  test("[BO-05 §4] [FO-07 §8] the size guide (free text and table) typed in the referentials is shown on the size guide page", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const suffix = uniqueSuffix(testInfo.project.name).toLowerCase();
    const chartName = `Grille E2E ${suffix}`;
    const measure = `Tour E2E ${suffix}`;

    await page.goto("/admin/referentiels?onglet=grilles");
    await (await whenInteractive(page.getByRole("button", { name: "Ajouter", exact: true }))).click();
    const createForm = page.getByRole("dialog", { name: "Ajouter" }).locator("form");
    await createForm.getByLabel("Nom").fill(chartName);
    await createForm.getByLabel("Adresse (slug)").fill(`${E2E_SIZE_CHART_PREFIX}-${suffix}`);
    await createForm.getByLabel("Tailles (dans l’ordre, séparées par des virgules)").fill("S, M");
    await createForm.getByRole("button", { name: "Créer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Enregistré." })).toBeVisible();

    await page.reload();
    await (await whenInteractive(page.getByRole("button", { name: `Modifier : ${chartName}`, exact: true }))).click();
    const panel = page.getByRole("dialog", { name: chartName, exact: true });
    await (await whenInteractive(panel.getByRole("button", { name: "Ajouter une mesure" }))).click();
    await panel.getByLabel("Libellé de la mesure, ligne 1").fill(measure);
    await panel.getByLabel(`${measure}, colonne S`).fill("88–93");
    await panel.getByLabel(`${measure}, colonne M`).fill("94–99");
    const guideEditor = panel.locator(".ProseMirror");
    await expect(guideEditor).toHaveAttribute("contenteditable", "true");
    await guideEditor.click();
    await page.keyboard.type(`Mesurez à plat ${suffix}`);
    await expect(guideEditor).toContainText(`Mesurez à plat ${suffix}`);
    await panel.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Enregistré." })).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto("/guide-des-tailles");
    await expect(page.getByRole("heading", { level: 1, name: "Guide des tailles" })).toBeVisible();
    const section = page.getByRole("region", { name: chartName });
    await expect(section.getByText(`Mesurez à plat ${suffix}`)).toBeVisible();
    await expect(section.getByRole("rowheader", { name: measure })).toBeVisible();
    await expect(section.getByRole("cell", { name: "94–99" })).toBeVisible();
    await expect(page.getByRole("rowheader", { name: "Tour de poitrine (cm)" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("[BO-05.7] deleting a category that has products moves them to another category of the same type", async ({ page }, testInfo) => {
    const suffix = uniqueSuffix(testInfo.project.name);
    const fixture = await givenCategoryWithProduct(suffix);
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/categories");
    await (await whenInteractive(page.getByRole("button", { name: `Modifier : ${fixture.from}`, exact: true }))).click();
    const panel = page.getByRole("dialog", { name: fixture.from, exact: true });
    await expect(panel.getByText("1 produit(s) sont classés dans cette catégorie.", { exact: false })).toBeVisible();
    await (await whenInteractive(panel.getByLabel("Déplacer les produits vers"))).selectOption({ label: fixture.to });
    await panel.getByRole("button", { name: "Déplacer et supprimer" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText(`passeront dans « ${fixture.to} »`);
    await dialog.getByRole("button", { name: "Déplacer et supprimer" }).click();

    // The deleted category leaves the list as soon as the action answers.
    await expect(page.getByRole("button", { name: `Modifier : ${fixture.from}`, exact: true })).toHaveCount(0);
    expect(await categoriesOfProduct(fixture.productId)).toContain(fixture.to);
    expect(await categoriesOfProduct(fixture.productId)).not.toContain(fixture.from);
    await expectNoHorizontalScroll(page);
  });
});
