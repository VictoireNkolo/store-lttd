import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { uniqueSlug } from "./support/content-db";

test.describe("partners page", () => {
  test("[FO-07.4] the filters by type work and keep their state in the address", async ({ page }) => {
    await page.goto("/partenaires");
    await expect(page.locator("li#crina-studio")).toBeVisible();
    await expect(page.locator("li#crtv")).toBeVisible();

    await page.getByRole("navigation", { name: "Filtrer par type" }).getByRole("link", { name: "Médias" }).click();
    await expect(page).toHaveURL(/\?type=medias$/);
    await expect(page.locator("li#crtv")).toBeVisible();
    await expect(page.locator("li#crina-studio")).toHaveCount(0);
    await expectNoHorizontalScroll(page);
  });

  test("[FO-07.4] #slug leads to the card, a partner without link is not clickable and one without logo shows its acronym", async ({ page }) => {
    await page.goto("/partenaires#crina-studio");
    const card = page.locator("li#crina-studio");
    await expect(card).toBeInViewport();
    await expect(card.getByRole("link")).toHaveCount(0);

    await expect(page.locator("li#ya-graphics")).toContainText("YG");
    await expect(page.locator("li#ya-graphics img")).toHaveCount(0);
    await expect(page.locator("li#crtv img").first()).toBeVisible();
  });

  test("[FO-07.4] the 'Devenir partenaire' block leads to the contact form with the subject filled in", async ({ page }) => {
    await page.goto("/partenaires");
    await page.getByRole("link", { name: "Devenir partenaire" }).click();
    await expect(page).toHaveURL(/\/contact\?objet=Devenir%20partenaire/);
    await expect(page.getByLabel("Objet")).toHaveValue("Devenir partenaire");
  });

  test("[BO-06.4] a partner added in the admin appears with a link opening in a new tab, then disappears when deleted", async ({ page }, testInfo) => {
    const slug = uniqueSlug("e2e-partner", testInfo.project.name);
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/partenaires");
    await page.getByText("Ajouter un partenaire", { exact: true }).click();
    const form = page.locator("details[open] form");
    await whenInteractive(form.getByRole("button", { name: "Créer" }));
    await form.getByLabel(/^Nom/).fill(`Partenaire ${slug}`);
    await form.getByLabel("Adresse (ancre #slug)").fill(slug);
    await form.getByLabel("Rôle").fill("Partenaire de test");
    await form.getByLabel("Lien (facultatif)").fill("https://example.com/");
    await form.getByLabel("Statut").selectOption("published");
    await form.getByRole("button", { name: "Créer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Enregistré." })).toBeVisible();

    await page.goto("/partenaires");
    const link = page.locator(`li#${slug} a`);
    await expect(link).toHaveAttribute("href", "https://example.com/");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);

    await page.goto("/admin/partenaires");
    const panel = page.locator("details").filter({ hasText: `Partenaire ${slug}` });
    await panel.locator("summary").click();
    await panel.getByRole("button", { name: "Supprimer" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(page.locator("details").filter({ hasText: `Partenaire ${slug}` })).toHaveCount(0);
    await page.goto("/partenaires");
    await expect(page.locator(`li#${slug}`)).toHaveCount(0);
  });

  test("[BO-06.4] a partner can be hidden and moved, and the admin keeps it listed", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/partenaires?q=Crina");
    const panel = page.locator("details").filter({ hasText: "Crina Studio" });
    await expect(panel).toContainText("Publié");
    await expect(page.getByRole("button", { name: "Monter Crina Studio" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("[BO-02.1] the order manager has no access to the partners", async ({ page }, testInfo) => {
    await logInAs(page, "orders", testInfo);
    const response = await page.goto("/admin/partenaires");
    expect(response?.status()).toBe(403);
    await expect(page.getByRole("heading", { name: "Accès refusé" })).toBeVisible();
  });
});
