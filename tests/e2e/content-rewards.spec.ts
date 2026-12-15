import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { uniqueSlug } from "./support/content-db";

async function pickMedia(page: Page, group: Locator, fileName: string): Promise<void> {
  await group.getByRole("button", { name: /Choisir dans la médiathèque|Modifier la sélection/ }).click();
  const picker = page.getByRole("dialog", { name: "Médiathèque" });
  await picker.getByRole("searchbox", { name: "Rechercher" }).fill(fileName);
  await picker.getByRole("button", { name: new RegExp(`Sélectionner ${fileName.replace(".", "\\.")}`) }).click();
  await picker.getByRole("button", { name: "Valider la sélection" }).click();
  await expect(picker).toBeHidden();
}

test.describe("rewards", () => {
  test("[BO-06.7] an award cannot be saved without its mandatory fields, and once complete it shows on the Rewards page", async ({ page }, testInfo) => {
    const slug = uniqueSlug("e2e-award", testInfo.project.name);
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/rewards");
    await page.getByText("Ajouter une récompense", { exact: true }).click();
    const form = page.locator("details[open] form");
    await whenInteractive(form.getByRole("button", { name: "Créer" }));

    await form.getByLabel(/^Nom/).fill(`Récompense ${slug}`);
    await form.getByLabel("Adresse (ancre #slug)").fill(slug);
    await form.getByLabel("Événement").fill(`Événement ${slug}`);
    await form.getByLabel("Catégorie").selectOption({ label: "Trophée" });
    await form.getByLabel("Année").fill("2023");
    await form.getByLabel("Statut").selectOption("published");
    await form.getByRole("button", { name: "Créer" }).click();
    await expect(form.locator("[role=alert]")).toContainText("Enregistrement impossible : il manque organisateur, photo principale, photo du trophée, attestation, photo de la cérémonie.");

    await form.getByLabel("Organisateur").fill("Organisateur E2E");
    await pickMedia(page, form.getByRole("group", { name: "Photo principale (remise du prix) *" }), "rewards1.jpg");
    await pickMedia(page, form.getByRole("group", { name: "Photo du trophée *" }), "affiche.jpg");
    await pickMedia(page, form.getByRole("group", { name: "Attestation (image ou PDF) *" }), "promoteur.jpg");
    await form.getByRole("button", { name: "Créer" }).click();
    await expect(form.locator("[role=alert]")).toContainText("il manque photo de la cérémonie");

    await pickMedia(page, form.getByRole("group", { name: "Photos de la cérémonie (au moins une) *" }), "rewards1.jpg");
    await form.getByRole("button", { name: "Créer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Enregistré." })).toBeVisible();

    await page.goto("/rewards");
    const award = page.locator(`article#${slug}`);
    await expect(award.getByRole("heading", { name: `Récompense ${slug}` })).toBeVisible();
    await expect(award).toContainText(`Événement ${slug}`);
    await expect(award).toContainText("Organisateur E2E");
    await expect(award).toContainText("2023");
    await expectNoHorizontalScroll(page);

    await award.getByRole("list", { name: /Galerie de/ }).getByRole("button").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("[BO-06.7] the list tells how many elements the seeded award still needs", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/rewards?q=SGBC");
    await expect(page.locator("details").filter({ hasText: "SGBC Awards 2020" })).toContainText(/\d élément\(s\) à compléter/);
  });

  test("[BO-02.1] the order manager has no access to the rewards", async ({ page }, testInfo) => {
    await logInAs(page, "orders", testInfo);
    const response = await page.goto("/admin/rewards");
    expect(response?.status()).toBe(403);
  });
});
