import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD } from "./support/accounts";
import { expectNoHorizontalScroll, fillLogin, logInAs } from "./support/admin";
import { createPendingActivation, createTeamAccount, uniqueSuffix } from "./support/db";

function userPanel(page: Page, email: string) {
  return page.locator("details").filter({ hasText: email });
}

async function logInWith(page: Page, email: string, password = E2E_PASSWORD): Promise<void> {
  await page.goto("/admin/connexion");
  await fillLogin(page, email, password);
  await expect(page).toHaveURL(/\/admin$/);
}

test.describe("admin users", () => {
  test.describe("without access to the users", () => {
    for (const account of ["shop", "orders", "editor"] as const) {
      test(`[BO-02.1] the ${account} account gets a 403 on the users and roles`, async ({ page }, testInfo) => {
        await logInAs(page, account, testInfo);

        const response = await page.goto("/admin/utilisateurs");

        expect(response?.status()).toBe(403);
        await expect(page.getByRole("heading", { name: "Accès refusé" })).toBeVisible();
        await expect(page.getByText("Ajouter un utilisateur")).toHaveCount(0);
      });
    }
  });

  test("[BO-10 §2] the Super administrator creates a user, who then appears in the list with their role", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const email = `invite-${uniqueSuffix(testInfo.project.name)}@ltdd.test`;

    await page.goto("/admin/utilisateurs");
    await expectNoHorizontalScroll(page);
    await page.getByText("Ajouter un utilisateur", { exact: true }).click();
    const form = page.locator("details[open] form");
    await form.getByLabel("Nom").fill("Mireille Invitée");
    await form.getByLabel("Adresse e-mail").fill(email);
    await form.getByLabel("Rôle").selectOption({ label: "Éditeur de contenu" });
    await form.getByRole("button", { name: "Créer et envoyer le lien d'activation" }).click();

    // Without a mail server in the test environment, the user is created and the failure to send is reported.
    await expect(page.getByRole("status").filter({ hasText: /^Utilisateur créé/ })).toBeVisible();
    await page.reload();
    const panel = userPanel(page, email);
    await expect(panel).toHaveCount(1);
    await expect(panel.locator("summary")).toContainText("Éditeur de contenu");
    await expect(panel.locator("summary")).toContainText("Actif");
    await expectNoHorizontalScroll(page);

  });

  test("[BO-10 §2] an e-mail already used is refused", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/utilisateurs");
    await page.getByText("Ajouter un utilisateur", { exact: true }).click();
    const form = page.locator("details[open] form");
    await form.getByLabel("Nom").fill("Doublon");
    await form.getByLabel("Adresse e-mail").fill(`e2e-shop-${testInfo.project.name}@ltdd.test`);
    await form.getByLabel("Rôle").selectOption({ label: "Éditeur de contenu" });
    await form.getByRole("button", { name: "Créer et envoyer le lien d'activation" }).click();

    await expect(form.getByText("Un utilisateur utilise déjà cette adresse e-mail.")).toBeVisible();
  });

  test("[BO-10.3] a user can neither change their own role nor deactivate themselves", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/utilisateurs");
    const own = page.locator("details").filter({ hasText: "(Vous)" });
    await own.locator("summary").click();

    await expect(own.getByLabel("Rôle")).toBeDisabled();
    await expect(own.getByText("Vous ne pouvez pas modifier votre propre rôle.")).toBeVisible();
    await expect(own.getByRole("button", { name: "Désactiver" })).toHaveCount(0);
    await expect(own.getByRole("button", { name: "Enregistrer" })).toBeVisible();
  });

  test("[BO-01.5] [BO-10 §2] deactivating a user closes their session at once, and reactivating lets them back in", async ({ page, browser }, testInfo) => {
    const email = `member-${uniqueSuffix(testInfo.project.name)}@ltdd.test`;
    await createTeamAccount({ email, name: "Membre Désactivable", roleCode: "EDITOR" });
    await logInAs(page, "admin", testInfo);
    const memberContext = await browser.newContext({ ...testInfo.project.use });
    const member = await memberContext.newPage();
    await logInWith(member, email);
    await member.goto("/admin/categories");
    await expect(member.getByRole("heading", { name: "Catégories", level: 1 })).toBeVisible();

    await page.goto("/admin/utilisateurs");
    const panel = userPanel(page, email);
    await panel.locator("summary").click();
    await panel.getByRole("button", { name: "Désactiver" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Désactiver" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Utilisateur désactivé." })).toBeVisible();
    await expect(panel.locator("summary")).toContainText("Désactivé");

    await member.goto("/admin/categories");
    await expect(member).toHaveURL(/\/admin\/connexion/);

    await panel.getByRole("button", { name: "Réactiver" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Utilisateur réactivé." })).toBeVisible();
    await logInWith(member, email);
    await memberContext.close();
  });

  test("[BO-10 §2] an invited user activates the account with the link, once", async ({ page }, testInfo) => {
    const email = `activation-${uniqueSuffix(testInfo.project.name)}@ltdd.test`;
    const { token } = await createPendingActivation(email);

    await page.goto(`/admin/activer?token=${token}`);
    await expect(page.getByRole("heading", { name: "Activation de votre compte" })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await page.getByLabel("Nouveau mot de passe").fill("activeTamtam2026");
    await page.getByLabel("Confirmez le mot de passe").fill("activeTamtam2026");
    await page.getByRole("button", { name: "Activer mon compte" }).click();

    await expect(page).toHaveURL(/\/admin\/connexion\?active=1/);
    await expect(page.getByText("Votre compte est activé.")).toBeVisible();
    await logInWith(page, email, "activeTamtam2026");

    await page.context().clearCookies();
    await page.goto(`/admin/activer?token=${token}`);
    await page.getByLabel("Nouveau mot de passe").fill("autreTamtam2026x");
    await page.getByLabel("Confirmez le mot de passe").fill("autreTamtam2026x");
    await page.getByRole("button", { name: "Activer mon compte" }).click();
    await expect(page.locator("form [role=alert]")).toContainText("Ce lien d'activation est invalide, expiré ou déjà utilisé.");
  });

  test("[BO-10 §2] a link without token is refused", async ({ page }) => {
    await page.goto("/admin/activer");

    await expect(page.getByText("Ce lien d'activation est invalide, expiré ou déjà utilisé.")).toBeVisible();
  });
});

test.describe("admin roles", () => {
  test("[BO-10 §2] the Super administrator role is locked", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/utilisateurs?onglet=roles");
    const role = page.getByRole("list", { name: "Rôles" }).getByRole("listitem").filter({ hasText: "Super administrateur" });
    await role.getByRole("link", { name: /Voir les droits/ }).click();

    await expect(role.getByText("Le Super administrateur garde tous les droits")).toBeVisible();
    await expect(role.getByRole("button", { name: "Enregistrer les droits" })).toHaveCount(0);
    await expect(role.getByLabel("Paramètres : Super administrateur")).toBeDisabled();
    await expectNoHorizontalScroll(page);
  });

  test("[BO-10 §2] a new role is created, and editing its matrix changes at once what its members can do", async ({ page, browser }, testInfo) => {
    // Two log-ins (Argon2) and a dozen pages: more than the default 30 s on a loaded machine.
    test.setTimeout(90_000);
    const suffix = uniqueSuffix(testInfo.project.name).toLowerCase();
    const roleName = `Stagiaire ${suffix}`;
    const email = `stagiaire-${suffix}@ltdd.test`;
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/utilisateurs?onglet=roles");
    await page.getByText("Créer un rôle", { exact: true }).click();
    const creation = page.locator("details[open] form");
    await creation.getByLabel("Nom du rôle").fill(roleName);
    await creation.getByLabel("Types de catégories et catégories : Créer un rôle").selectOption("read");
    await creation.getByLabel("Tableau de bord : Créer un rôle").selectOption("read");
    await creation.getByRole("button", { name: "Créer le rôle" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Rôle créé." })).toBeVisible();

    await page.reload();
    const role = page.getByRole("list", { name: "Rôles" }).getByRole("listitem").filter({ hasText: roleName });
    await expect(role).toHaveCount(1);

    await createTeamAccount({ email, roleCode: `STAGIAIRE_${suffix.toUpperCase()}` });
    const memberContext = await browser.newContext({ ...testInfo.project.use });
    const member = await memberContext.newPage();
    await logInWith(member, email);
    await member.goto("/admin/categories");
    await expect(member.getByText("Consultation seule : votre rôle ne permet pas de modifier ce module.")).toBeVisible();
    expect((await member.goto("/admin/produits"))?.status()).toBe(403);

    await role.getByRole("link", { name: /Modifier les droits/ }).click();
    await role.getByLabel(`Types de catégories et catégories : ${roleName}`).selectOption("manage");
    await role.getByLabel(`Produits, variantes et référentiels : ${roleName}`).selectOption("read");
    await role.getByRole("button", { name: "Enregistrer les droits" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Droits enregistrés." })).toBeVisible();

    await member.goto("/admin/categories");
    await expect(member.getByText("Consultation seule")).toHaveCount(0);
    await expect(member.getByText("Ajouter", { exact: true })).toBeVisible();
    expect((await member.goto("/admin/produits"))?.status()).toBe(200);
    await memberContext.close();

    await page.goto(`/admin/journal?module=users&action=roles.permissions_updated`);
    await expect(page.getByRole("list", { name: "Entrées du journal" }).getByText("Droits d'un rôle modifiés").first()).toBeVisible();
  });
});
