import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs } from "./support/admin";

test.describe("admin catalog referentials", () => {
  test("[BO-05.1] a new category type is created and listed", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const suffix = `${testInfo.project.name === "mobile-390" ? "m" : "d"}${Date.now().toString().slice(-6)}`;

    await page.goto("/admin/categories?onglet=types");
    await page.getByText("Ajouter", { exact: true }).click();
    const form = page.locator("details[open] form");
    await form.getByLabel("Nom").fill(`Occasion ${suffix}`);
    await form.getByLabel("Adresse (slug)").fill(`occasion-${suffix}`);
    await form.getByRole("button", { name: "Créer" }).click();

    await expect(form.getByText("Enregistré.")).toBeVisible();
    await page.reload();
    await expect(page.locator("summary").filter({ hasText: `Occasion ${suffix}` })).toHaveCount(1);
    await expectNoHorizontalScroll(page);
  });

  test("[BO-05.7] a color used by products cannot be deleted, and the reason is explained", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/referentiels");
    const panel = page.locator("details").filter({ hasText: "Noir" }).first();
    await panel.locator("summary").click();
    await panel.getByRole("button", { name: "Supprimer" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();

    await expect(panel.getByText(/Suppression impossible : cette couleur est utilisée par \d+ produit\(s\) ou variante\(s\)\./)).toBeVisible();
  });

  test("[BO-05.7] the primary brand LTDD offers no deletion", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/series?onglet=marques");
    const panel = page.locator("details").filter({ hasText: "Marque principale" }).first();
    await panel.locator("summary").click();

    await expect(panel.getByRole("button", { name: "Enregistrer" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Supprimer" })).toHaveCount(0);
  });

  test("[BO-02.1] the editor reads the categories without editing them", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);

    await page.goto("/admin/categories");

    await expect(page.getByText("Consultation seule : votre rôle ne permet pas de modifier ce module.")).toBeVisible();
    await expect(page.getByText("Ajouter", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Public" })).toBeVisible();
  });
});
