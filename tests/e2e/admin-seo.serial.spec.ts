import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, formAlert, logInAs, whenInteractive } from "./support/admin";
import { uniqueSlug } from "./support/content-db";

// The SEO defaults are global settings: the `serial-*` projects run this spec alone.
test.describe.configure({ mode: "serial" });

const SEO_TAB = "/admin/parametres?onglet=referencement";

async function createPublishedPage(page: Page, slug: string): Promise<void> {
  await page.goto("/admin/pages");
  await page.getByText("Créer une page", { exact: true }).click();
  const form = page.locator("details[open] form");
  await whenInteractive(form.getByRole("button", { name: "Créer" }));
  await form.getByLabel("Titre").fill(`Page ${slug}`);
  await form.getByLabel("Adresse (slug)").fill(slug);
  await form.getByRole("button", { name: "Créer" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[a-z0-9]+$/);

  await page.getByLabel("Type de bloc").selectOption("text");
  await (await whenInteractive(page.getByRole("button", { name: "Ajouter un bloc" }))).click();
  const block = page.locator('[data-block-type="text"]').last();
  await block.getByLabel("Titre", { exact: true }).fill("Notre histoire");
  const editor = block.getByRole("textbox", { name: "Texte", exact: true });
  await editor.click();
  await page.keyboard.type("Un texte");
  await (await whenInteractive(page.getByRole("button", { name: "Enregistrer le brouillon" }))).click();
  await expect(page.getByText("Enregistré.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Publier", exact: true }).click();
  await expect(page.getByText("Page publiée.")).toBeVisible();
}

async function changeSlug(page: Page, slug: string): Promise<void> {
  await page.getByLabel("Adresse (slug)").fill(slug);
  await (await whenInteractive(page.getByRole("button", { name: "Enregistrer le brouillon" }))).click();
  await expect(page.getByText("Enregistré.", { exact: true })).toBeVisible();
}

test.describe("redirections", () => {
  test("[BO-07.7] a changed slug keeps the old address alive with a 301, without chain or loop", async ({ page, request }, testInfo) => {
    const first = uniqueSlug("e2e-seo", testInfo.project.name);
    const second = `${first}-bis`;
    await logInAs(page, "admin", testInfo);
    await createPublishedPage(page, first);
    expect((await request.get(`/${first}`, { maxRedirects: 0 })).status()).toBe(200);

    await changeSlug(page, second);
    // The confirmation of the first save is still on screen: wait for the redirect itself.
    await expect.poll(async () => (await request.get(`/${first}`, { maxRedirects: 0 })).status()).toBe(301);
    const moved = await request.get(`/${first}?utm_source=whatsapp`, { maxRedirects: 0 });
    expect(moved.status()).toBe(301);
    expect(moved.headers().location).toMatch(new RegExp(`/${second}\\?utm_source=whatsapp$`));
    expect((await request.get(`/${second}`, { maxRedirects: 0 })).status()).toBe(200);

    // Back to the first address: the old redirect is removed, the other one is the only left (no A→B then B→A).
    await changeSlug(page, first);
    await expect.poll(async () => (await request.get(`/${first}`, { maxRedirects: 0 })).status()).toBe(200);
    const back = await request.get(`/${second}`, { maxRedirects: 0 });
    expect(back.status()).toBe(301);
    expect(back.headers().location).toMatch(new RegExp(`/${first}$`));

    await page.goto(SEO_TAB);
    await expect(page.getByRole("row", { name: new RegExp(`/${second}\\s+/${first}\\s+Automatique`) })).toBeVisible();
    await expectNoHorizontalScroll(page);

    // The Super administrator removes it; the old address is gone.
    await page.getByRole("button", { name: `Supprimer la redirection de /${second}` }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
    // The row leaves the list, and its message with it.
    await expect(page.getByRole("button", { name: `Supprimer la redirection de /${second}` })).toHaveCount(0);
    expect((await request.get(`/${second}`, { maxRedirects: 0 })).status()).toBe(404);
  });

  test("[BO-07.7] a manual redirection is created, refused when it closes a loop, and journaled", async ({ page, request }, testInfo) => {
    const from = `/${uniqueSlug("e2e-ancien", testInfo.project.name)}`;
    await logInAs(page, "admin", testInfo);
    await page.goto(SEO_TAB);

    await (await whenInteractive(page.getByRole("button", { name: "Ajouter la redirection" }))).click();
    await expect(formAlert(page).first()).toBeVisible();

    const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Ajouter la redirection" }) });
    await form.getByLabel("Ancienne adresse").fill("/admin/produits");
    await form.getByLabel("Nouvelle adresse").fill("/store");
    await form.getByRole("button", { name: "Ajouter la redirection" }).click();
    await expect(formAlert(page)).toContainText("ne peut pas viser /admin");

    await form.getByLabel("Ancienne adresse").fill(from);
    await form.getByLabel("Nouvelle adresse").fill("/store");
    await form.getByRole("button", { name: "Ajouter la redirection" }).click();
    await expect(page.getByText("Redirection ajoutée.")).toBeVisible();
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(response.headers().location).toMatch(/\/store$/);

    await form.getByLabel("Ancienne adresse").fill("/store");
    await form.getByLabel("Nouvelle adresse").fill(from);
    await form.getByRole("button", { name: "Ajouter la redirection" }).click();
    await expect(formAlert(page)).toContainText("créerait une boucle");

    await page.goto(`/admin/journal?module=seo&action=redirect.created`);
    const entry = page.locator("li").filter({ hasText: from }).first();
    await expect(entry.getByText("Redirection créée")).toBeVisible();
    await entry.getByText("Modifications").click();
    await expect(entry.getByText(from)).toBeVisible();
    await page.goto(SEO_TAB);
    await page.getByRole("button", { name: `Supprimer la redirection de ${from}` }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(page.getByRole("button", { name: `Supprimer la redirection de ${from}` })).toHaveCount(0);
  });

  test("[BO-02.1] the editor manages the SEO from its own screen but cannot delete a redirection; the order manager has no access", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);
    await page.goto("/admin/referencement");
    await expect(page.getByRole("heading", { name: "Redirections 301" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ajouter la redirection" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Supprimer/ })).toHaveCount(0);
    await expectNoHorizontalScroll(page);
    expect((await page.goto("/admin/parametres"))?.status()).toBe(403);

    await page.context().clearCookies();
    await logInAs(page, "orders", testInfo);
    expect((await page.goto("/admin/referencement"))?.status()).toBe(403);
  });
});

test.describe("global SEO settings", () => {
  test("[BO-07 §6] the defaults are saved, validated and journaled", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto(SEO_TAB);

    const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Enregistrer" }) });
    await (await whenInteractive(form.getByRole("button", { name: "Enregistrer" }))).click();
    await form.getByLabel("Modèle de titre").fill("LTDD seulement");
    await form.getByRole("button", { name: "Enregistrer" }).click();
    await expect(formAlert(page)).toContainText("Valeur invalide pour « Modèle de titre »");

    // The toast of the first save is still on screen for a few seconds: wait for it to go, so that the next
    // "saved" really belongs to the second save.
    await expect(page.getByText("Référencement enregistré.")).toBeHidden();
    await form.getByLabel("Modèle de titre").fill("%s | LTDD Yaoundé");
    await form.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Référencement enregistré.")).toBeVisible();

    // A page without its own SEO title takes the template (server-rendered).
    await page.goto("/store");
    await expect(page).toHaveTitle(/\| LTDD Yaoundé$/);
    await expectNoHorizontalScroll(page);

    await page.goto(SEO_TAB);
    await page.getByLabel("Modèle de titre").fill("%s | LTDD");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Référencement enregistré.")).toBeVisible();
  });
});
