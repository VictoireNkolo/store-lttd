import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs } from "./support/admin";

test.describe("admin catalog", () => {
  test("[BO-02.1] the order manager reads the products but cannot create one, even by direct URL", async ({ page }, testInfo) => {
    await logInAs(page, "orders", testInfo);

    await page.goto("/admin/produits");
    await expect(page.getByRole("heading", { name: "Produits", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ajouter un produit" })).toHaveCount(0);
    await expectNoHorizontalScroll(page);

    const response = await page.goto("/admin/produits/nouveau");
    expect(response?.status()).toBe(403);
    await expect(page.getByRole("heading", { name: "Accès refusé" })).toBeVisible();
  });

  test("[BO-02.2] the order manager updates the stock of a variant", async ({ page }, testInfo) => {
    await logInAs(page, "orders", testInfo);
    const size = testInfo.project.name === "mobile-390" ? "XS" : "S";
    const stock = String(10 + Math.floor(Math.random() * 80));

    await page.goto("/admin/produits?q=LTDD-TS-001");
    await page.getByText("Stock par couleur et par taille").first().click();
    const cell = page.getByRole("spinbutton", { name: `Stock Noir ${size}` });
    await cell.fill(stock);
    await cell.blur();
    await expect(page.getByText("Stock enregistré.")).toBeVisible();

    await page.reload();
    await page.getByText("Stock par couleur et par taille").first().click();
    await expect(page.getByRole("spinbutton", { name: `Stock Noir ${size}` })).toHaveValue(stock);
  });

  test("[BO-02.4] the editor sees the products in read-only mode", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);

    await page.goto("/admin/produits");

    await expect(page.getByText("Consultation seule : votre rôle ne permet pas de modifier ce module.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Publier" })).toHaveCount(0);
  });

  test("[BO-05.4] an incomplete product cannot be published and the checklist says why", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const suffix = `${testInfo.project.name === "mobile-390" ? "M" : "D"}${Date.now().toString().slice(-6)}`;

    await page.goto("/admin/produits/nouveau");
    await page.getByRole("textbox", { name: "Nom", exact: true }).fill(`Produit E2E ${suffix}`);
    await page.getByRole("textbox", { name: "Référence", exact: true }).fill(`E2E-${suffix}`);
    await page.getByLabel("Prix de référence (FCFA)").fill("15000");
    await page.getByRole("checkbox", { name: "Hommes" }).check();
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page).toHaveURL(/\/admin\/produits\/[a-z0-9]+\?cree=1/);
    await expectNoHorizontalScroll(page);

    await page.getByRole("button", { name: "Publier" }).click();

    await expect(page.getByText("Publication impossible. Il manque :")).toBeVisible();
    await expect(page.getByText("au moins une image (section « Photos par couleur »)")).toBeVisible();
    await expect(page.getByText("une catégorie « Type d'article »")).toBeVisible();
    await expect(page.getByText("Brouillon", { exact: true }).first()).toBeVisible();
  });

  test("searches products by reference", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/produits");
    await page.getByRole("searchbox", { name: "Rechercher" }).fill("LTDD-TS-001");
    await page.getByRole("button", { name: "Filtrer" }).click();

    await expect(page).toHaveURL(/q=LTDD-TS-001/);
    await expect(page.getByText("1 résultat(s)")).toBeVisible();
    await expect(page.getByRole("link", { name: "T-shirt Main du Temps", exact: true })).toBeVisible();
  });
});
