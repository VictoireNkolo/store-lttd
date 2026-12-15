import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs } from "./support/admin";
import { uniqueSuffix } from "./support/db";

const SETTINGS_TABS = ["Identité", "Coordonnées", "WhatsApp", "Commerce", "Apparence", "Référencement", "Notifications", "Maintenance", "Sécurité", "Conservation", "Intégrations"];

function tabs(page: Page) {
  return page.getByRole("navigation", { name: "Groupes de paramètres" }).getByRole("link");
}

test.describe("admin settings", () => {
  test("[BO-02.1] the shop administrator reads the settings without editing them, and never sees the Super administrator groups", async ({ page }, testInfo) => {
    await logInAs(page, "shop", testInfo);

    await page.goto("/admin/parametres");

    await expect(page.getByRole("heading", { name: "Paramètres généraux", level: 1 })).toBeVisible();
    await expect(page.getByText("Consultation seule : votre rôle ne permet pas de modifier ce module.")).toBeVisible();
    await expect(tabs(page)).toHaveText(["Identité", "Coordonnées", "Commerce", "Apparence", "Référencement", "Notifications"]);
    await expect(page.getByLabel("Nom de la boutique")).toBeDisabled();
    await expect(page.getByRole("button", { name: "Enregistrer" })).toHaveCount(0);
    await expectNoHorizontalScroll(page);

    await page.goto("/admin/parametres?onglet=whatsapp");
    await expect(page.getByLabel("Numéro de destination")).toHaveCount(0);
    await expect(tabs(page).first()).toHaveAttribute("aria-current", "page");
    await page.goto("/admin/parametres?onglet=maintenance");
    await expect(page.getByLabel("Activer la page de maintenance")).toHaveCount(0);
  });

  test.describe("without access to the settings", () => {
    for (const account of ["orders", "editor"] as const) {
      test(`[BO-02.1] the ${account} account gets a 403 on the settings`, async ({ page }, testInfo) => {
        await logInAs(page, account, testInfo);

        const response = await page.goto("/admin/parametres");

        expect(response?.status()).toBe(403);
        await expect(page.getByRole("heading", { name: "Accès refusé" })).toBeVisible();
        await expect(page.getByLabel("Nom de la boutique")).toHaveCount(0);
      });
    }
  });

  test("[BO-10 §1] the Super administrator sees the nine groups with their starting values", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/parametres");
    await expect(tabs(page)).toHaveText(SETTINGS_TABS);
    await expect(page.getByLabel("Nom de la boutique")).toHaveValue("Le Temps De Dieu (LTDD)");
    await expect(page.getByRole("button", { name: "Enregistrer" })).toBeVisible();
    await expectNoHorizontalScroll(page);

    for (const [slug, field, value] of [
      ["coordonnees", "address", "Nouvelle route Tam-tam, Yaoundé, Cameroun"],
      ["whatsapp", "number", "237679175746"],
      ["commerce", "referencePrefix", "CMD"],
      ["apparence", "accentColor", "#FCD116"],
    ] as const) {
      await page.goto(`/admin/parametres?onglet=${slug}`);
      await expect(page.locator(`[name="${field}"]`)).toHaveValue(value);
      await expectNoHorizontalScroll(page);
    }
  });

  test("[BO-10 §1] invalid values are refused with the name of the field", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/parametres?onglet=commerce");
    await page.getByLabel("Préfixe des références de commande").fill("cmd-1");
    await page.getByRole("button", { name: "Enregistrer" }).click();

    await expect(page.locator("form [role=alert]")).toHaveText("Valeur invalide pour « Préfixe des références de commande ».");
    await expect(page.getByLabel("Préfixe des références de commande")).toHaveValue("cmd-1");
  });

  test("[BO-10.4] D11 a secret typed in Integrations is never shown again, and the journal does not keep it", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const suffix = uniqueSuffix(testInfo.project.name);
    const appId = `app-${suffix}`;
    const secret = `secret-${suffix}-xyz`;

    await page.goto("/admin/parametres?onglet=integrations");
    const meta = page.locator("details").filter({ hasText: "Meta (Facebook et Instagram)" });
    await meta.locator("summary").click();
    await meta.getByLabel("Identifiant de l'application (App ID)").fill(appId);
    await meta.getByLabel("Clé secrète de l'application (App Secret)").fill(secret);
    await meta.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Paramètres enregistrés." })).toBeVisible();

    await page.reload();
    await meta.locator("summary").click();
    await expect(meta.getByText("Configuré", { exact: true })).toBeVisible();
    await expect(meta.getByLabel("Identifiant de l'application (App ID)")).toHaveValue(appId);
    await expect(meta.getByLabel("Clé secrète de l'application (App Secret)")).toHaveValue("");
    await expect(meta.getByLabel("Clé secrète de l'application (App Secret)")).toHaveAttribute("type", "password");
    expect(await page.content()).not.toContain(secret);
    await expectNoHorizontalScroll(page);

    await page.goto("/admin/journal?action=integrations.updated");
    await expect(page.getByRole("list", { name: "Entrées du journal" }).getByText("Identifiants d'intégration modifiés").first()).toBeVisible();
    expect(await page.content()).not.toContain(secret);
  });
});
