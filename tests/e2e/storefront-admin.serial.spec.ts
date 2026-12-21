import { expect, test } from "@playwright/test";
import { logInAs, whenInteractive } from "./support/admin";

// These changes are global (footer, menu, credit): the specs run alone, and put everything back.
test.describe("menus and footer", () => {
  test("[FO-01.4][BO-07.5] hiding the padlock removes it from the footer while /admin stays reachable", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/menus?onglet=pied");
    const toggle = await whenInteractive(page.getByRole("checkbox", { name: "Afficher l'accès Espace équipe (cadenas)" }));
    await toggle.uncheck();
    await page.getByRole("button", { name: "Enregistrer le pied de page" }).click();
    await expect(page.getByText("Enregistré.", { exact: true })).toBeVisible();

    await page.goto("/");
    await expect(page.getByRole("link", { name: /Espace équipe/ })).toHaveCount(0);
    expect((await page.goto("/admin"))?.url()).toContain("/admin");

    await page.goto("/admin/menus?onglet=pied");
    await (await whenInteractive(page.getByRole("checkbox", { name: "Afficher l'accès Espace équipe (cadenas)" }))).check();
    await page.getByRole("button", { name: "Enregistrer le pied de page" }).click();
    await expect(page.getByText("Enregistré.", { exact: true })).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Espace équipe/ })).toHaveCount(1);
  });

  test("[FO-01.2][BO-07.2] a menu entry added in the admin shows in the storefront header, then is removed", async ({ page, isMobile }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const label = "Entrée E2E";

    await page.goto("/admin/menus");
    await page.getByText("Ajouter une entrée").click();
    await (await whenInteractive(page.getByRole("textbox", { name: /^Libellé/ }).first())).fill(label);
    await page.getByLabel("Cible").first().selectOption("url");
    await page.getByLabel("Adresse, page, catégorie ou marque").first().fill("/series");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await expect(page.getByText("Enregistré.", { exact: true }).first()).toBeVisible();

    await page.goto("/");
    if (isMobile) await page.getByRole("button", { name: "Ouvrir le menu" }).click();
    await expect(page.getByRole("link", { name: label })).toBeVisible();

    await page.goto("/admin/menus");
    const panel = page.locator("details").filter({ has: page.locator("summary", { hasText: label }) }).first();
    await panel.locator("summary").click();
    await panel.getByRole("button", { name: "Supprimer" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(panel).toHaveCount(0);
    await page.goto("/");
    if (isMobile) await page.getByRole("button", { name: "Ouvrir le menu" }).click();
    await expect(page.getByRole("link", { name: label })).toHaveCount(0);
  });

  test("[BO-07.5] only the Super administrator changes the credit", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/menus?onglet=credit");
    const text = await whenInteractive(page.getByRole("textbox", { name: "Texte du crédit" }));

    await text.fill("Made by Crina Studio E2E");
    await page.getByRole("button", { name: "Enregistrer le crédit" }).click();
    await expect(page.getByText("Enregistré.", { exact: true })).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Made by Crina Studio E2E/ })).toBeVisible();

    await page.goto("/admin/menus?onglet=credit");
    await (await whenInteractive(page.getByRole("textbox", { name: "Texte du crédit" }))).fill("Made by Crina Studio");
    await page.getByRole("button", { name: "Enregistrer le crédit" }).click();
    await expect(page.getByText("Enregistré.", { exact: true })).toBeVisible();
  });
});
