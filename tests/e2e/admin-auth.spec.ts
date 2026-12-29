import { expect, test } from "@playwright/test";
import { E2E_PASSWORD, e2eEmail } from "./support/accounts";
import { expectLoginRejected, expectNoHorizontalScroll, fillLogin, formAlert, logInAs } from "./support/admin";
import { mailpitAvailable, waitForLinkSentTo } from "./support/mailpit";

test.describe("admin access", () => {
  test("[BO-01.1] an admin page without session leads to the login, then back to the requested page", async ({ page }, testInfo) => {
    await page.goto("/admin?onglet=semaine");

    await expect(page).toHaveURL(/\/admin\/connexion\?next=%2Fadmin%3Fonglet%3Dsemaine/);
    await expectNoHorizontalScroll(page);

    await fillLogin(page, e2eEmail("admin", testInfo.project.name), E2E_PASSWORD);

    await expect(page).toHaveURL(/\/admin\?onglet=semaine$/);
    await expect(page.getByRole("heading", { name: "Tableau de bord" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("[BO-01.7] the login is one step, e-mail and password, with no second factor anywhere", async ({ page }, testInfo) => {
    await page.goto("/admin/connexion");
    const fields = page.locator("form input:not([type=hidden])");
    await expect(fields).toHaveCount(2);
    await expect(page.getByLabel("Adresse e-mail")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Mot de passe", exact: true })).toBeVisible();

    await fillLogin(page, e2eEmail("admin", testInfo.project.name), E2E_PASSWORD);
    await expect(page).toHaveURL(/\/admin$/);
    for (const screen of ["/admin/parametres", "/admin/utilisateurs"]) {
      await page.goto(screen);
      await expect(page.getByText(/double authentification|deux facteurs|2FA|code de vérification/i)).toHaveCount(0);
    }
  });

  test("[BO-01.2] the error message is identical for an unknown e-mail and a wrong password", async ({ page }, testInfo) => {
    await page.goto("/admin/connexion");
    await fillLogin(page, "inconnu@ltdd.test", "whatever2026x");
    const unknownMessage = await formAlert(page).textContent();

    await fillLogin(page, e2eEmail("admin", testInfo.project.name), "wrong-password1");
    const wrongPasswordMessage = await formAlert(page).textContent();

    expect(unknownMessage).toBe("Identifiants incorrects.");
    expect(wrongPasswordMessage).toBe(unknownMessage);
  });

  test("[BO-01.2] five failures lock the account, even for the right password", async ({ page }, testInfo) => {
    const email = e2eEmail("locked", testInfo.project.name);
    await page.goto("/admin/connexion");
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await fillLogin(page, email, `bad-password-${attempt}x`);
      await expectLoginRejected(page);
    }

    await fillLogin(page, email, E2E_PASSWORD);

    await expect(formAlert(page)).toHaveText("Identifiants incorrects.");
    await expect(page).toHaveURL(/\/admin\/connexion/);
  });

  test("[BO-11 §4] an account created with a provisional password must change it first", async ({ page }, testInfo) => {
    await page.goto("/admin/connexion");
    await fillLogin(page, e2eEmail("first", testInfo.project.name), E2E_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/changer-mot-de-passe$/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/changer-mot-de-passe$/);

    await page.getByLabel("Mot de passe actuel").fill(E2E_PASSWORD);
    await page.getByLabel("Nouveau mot de passe").fill("Q1W2E3R4T5");
    await page.getByLabel("Confirmez le mot de passe").fill("Q1W2E3R4T5");
    await page.getByRole("button", { name: "Enregistrer et continuer" }).click();
    await expect(formAlert(page)).toHaveText("Ce mot de passe figure parmi les plus courants : choisissez-en un autre.");
    await expect(page).toHaveURL(/\/admin\/changer-mot-de-passe$/);

    await page.getByLabel("Mot de passe actuel").fill(E2E_PASSWORD);
    await page.getByLabel("Nouveau mot de passe").fill("nouveauTamtam2026");
    await page.getByLabel("Confirmez le mot de passe").fill("nouveauTamtam2026");
    await page.getByRole("button", { name: "Enregistrer et continuer" }).click();

    await expect(page).toHaveURL(/\/admin$/);
  });

  test("logging out closes the session", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.getByRole("button", { name: "Déconnexion" }).click();

    await expect(page).toHaveURL(/\/admin\/connexion\?deconnecte=1/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/connexion/);
  });

  test("[BO-01 §2] forgot password answers the same way whether the account exists or not", async ({ page }) => {
    await page.goto("/admin/mot-de-passe-oublie");
    await page.getByLabel("Adresse e-mail").fill("inconnu@ltdd.test");
    await page.getByRole("button", { name: "Envoyer le lien" }).click();

    await expect(page.getByRole("status")).toHaveText("Si un compte existe pour cette adresse, un lien vient d'être envoyé.");
  });

  test("[BO-01.3] the e-mailed reset link changes the password once", async ({ page }, testInfo) => {
    test.skip(!(await mailpitAvailable()), "Mailpit is not running (development only).");
    const email = e2eEmail("reset", testInfo.project.name);

    await page.goto("/admin/mot-de-passe-oublie");
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.getByRole("button", { name: "Envoyer le lien" }).click();
    await expect(page.getByRole("status")).toBeVisible();
    const link = await waitForLinkSentTo(email, /http:\/\/localhost:\d+\/admin\/reinitialiser\?token=\S+/);

    await page.goto(link);
    await page.getByLabel("Nouveau mot de passe").fill("resetTamtam2026");
    await page.getByLabel("Confirmez le mot de passe").fill("resetTamtam2026");
    await page.getByRole("button", { name: "Enregistrer le mot de passe" }).click();
    await expect(page).toHaveURL(/\/admin\/connexion\?reinitialise=1/);

    await fillLogin(page, email, "resetTamtam2026");
    await expect(page).toHaveURL(/\/admin$/);

    await page.goto(link);
    await page.getByLabel("Nouveau mot de passe").fill("encoreTamtam2026");
    await page.getByLabel("Confirmez le mot de passe").fill("encoreTamtam2026");
    await page.getByRole("button", { name: "Enregistrer le mot de passe" }).click();
    await expect(formAlert(page)).toContainText("n'est plus valide");
  });

  test("[BO-01.6] admin pages are not indexable", async ({ request }) => {
    const response = await request.get("/admin/connexion");

    expect(response.headers()["x-robots-tag"]).toContain("noindex");
  });

  test("[BO-03.1] the menu opens as a drawer on mobile and closes with Escape", async ({ page, isMobile }, testInfo) => {
    test.skip(!isMobile, "Drawer behaviour is specific to small screens.");
    await logInAs(page, "orders", testInfo);

    const menuButton = page.getByRole("button", { name: "Ouvrir le menu" });
    await menuButton.click();
    await expect(menuButton).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("navigation", { name: "Navigation de l'administration" }).getByRole("link", { name: "Tableau de bord" })).toBeInViewport();

    await page.keyboard.press("Escape");
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
    await expectNoHorizontalScroll(page);
  });
});
