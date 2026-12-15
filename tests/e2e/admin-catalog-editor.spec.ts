import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { categoriesOfProduct, E2E_SIZE_CHART_PREFIX, givenCategoryWithProduct } from "./support/catalog-fixtures";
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

test.describe("catalog editor: referentials and categories", () => {
  test("[BO-05 §4] [FO-07 §8] the size guide typed in the referentials is shown on the size guide page", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const suffix = uniqueSuffix(testInfo.project.name).toLowerCase();
    const chartName = `Grille E2E ${suffix}`;
    const measure = `Tour E2E ${suffix}`;

    await page.goto("/admin/referentiels?onglet=grilles");
    await page.getByText("Ajouter", { exact: true }).click();
    const createForm = page.locator("details[open] form");
    await createForm.getByLabel("Nom").fill(chartName);
    await createForm.getByLabel("Adresse (slug)").fill(`${E2E_SIZE_CHART_PREFIX}-${suffix}`);
    await createForm.getByLabel("Tailles (dans l’ordre, séparées par des virgules)").fill("S, M");
    await createForm.getByRole("button", { name: "Créer" }).click();
    await expect(createForm.getByText("Enregistré.")).toBeVisible();

    await page.reload();
    const panel = page.locator("details").filter({ hasText: chartName });
    await panel.locator("summary").click();
    await (await whenInteractive(panel.getByRole("button", { name: "Ajouter une mesure" }))).click();
    await panel.getByLabel("Libellé de la mesure, ligne 1").fill(measure);
    await panel.getByLabel(`${measure}, colonne S`).fill("88–93");
    await panel.getByLabel(`${measure}, colonne M`).fill("94–99");
    await panel.getByRole("button", { name: "Enregistrer" }).click();
    await expect(panel.getByText("Enregistré.")).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto("/guide-des-tailles");
    await expect(page.getByRole("heading", { level: 1, name: "Guide des tailles" })).toBeVisible();
    const section = page.getByRole("region", { name: chartName });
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
    const panel = page.locator("details").filter({ has: page.locator("summary", { hasText: fixture.from }) });
    await panel.locator("summary").click();
    await expect(panel.getByText("1 produit(s) sont classés dans cette catégorie.", { exact: false })).toBeVisible();
    await (await whenInteractive(panel.getByLabel("Déplacer les produits vers"))).selectOption({ label: fixture.to });
    await panel.getByRole("button", { name: "Déplacer et supprimer" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText(`passeront dans « ${fixture.to} »`);
    await dialog.getByRole("button", { name: "Déplacer et supprimer" }).click();

    // The deleted category leaves the list as soon as the action answers.
    await expect(page.locator("summary", { hasText: fixture.from })).toHaveCount(0);
    expect(await categoriesOfProduct(fixture.productId)).toContain(fixture.to);
    expect(await categoriesOfProduct(fixture.productId)).not.toContain(fixture.from);
    await expectNoHorizontalScroll(page);
  });
});
