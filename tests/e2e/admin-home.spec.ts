import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";

test.describe("admin home and menus", () => {
  test("[BO-02.1] the order manager can open neither the home page nor the menus, even by direct URL", async ({ page }, testInfo) => {
    await logInAs(page, "orders", testInfo);

    for (const path of ["/admin/accueil", "/admin/menus"]) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(403);
      await expect(page.getByRole("heading", { name: "Accès refusé" })).toBeVisible();
    }
  });

  test("[BO-02.4] the editor sees the credit in read-only mode", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);

    await page.goto("/admin/menus?onglet=credit");

    await expect(page.getByText("Le crédit de réalisation n'est modifiable que par le Super administrateur.")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Texte du crédit" })).toBeDisabled();
    await expectNoHorizontalScroll(page);
  });

  test("[BO-06.2] the home page admin lists the sections and the settings, and the editor can manage them", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);

    await page.goto("/admin/accueil");
    await expect(page.getByRole("heading", { name: "Page d'accueil", level: 1 })).toBeVisible();
    await expect(page.getByText("Pour qui ?").first()).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto("/admin/accueil?onglet=slides");
    const duration = await whenInteractive(page.getByRole("spinbutton", { name: "Durée par image (secondes)" }));
    await expect(duration).toHaveValue("5");
    await expect(page.getByText("Aucun texte ne doit être incrusté dans les images")).toBeVisible();
  });

  test("[BO-06.3] an announcement is created with its period, then removed after confirmation", async ({ page }, testInfo) => {
    await logInAs(page, "shop", testInfo);
    const text = `Annonce E2E ${testInfo.project.name}`;

    await page.goto("/admin/accueil?onglet=bandeau");
    await page.locator("summary").filter({ hasText: "Ajouter" }).first().click();
    await (await whenInteractive(page.getByRole("textbox", { name: /^Message/ }).first())).fill(text);
    await page.getByLabel("Début (heure de Douala)").first().fill("2030-01-01T08:00");
    await page.getByLabel("Fin (heure de Douala)").first().fill("2030-01-31T08:00");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await expect(page.getByText("Enregistré.", { exact: true }).first()).toBeVisible();

    await page.reload();
    const panel = page.locator("details").filter({ has: page.locator("summary", { hasText: text }) });
    await expect(panel).toBeVisible();
    await panel.locator("summary").click();
    await panel.getByRole("button", { name: "Supprimer" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(panel).toHaveCount(0);
  });
});
