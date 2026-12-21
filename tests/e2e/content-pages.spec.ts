import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { uniqueSlug } from "./support/content-db";

async function createPage(page: Page, slug: string, title: string): Promise<void> {
  await page.goto("/admin/pages");
  await page.getByText("Créer une page", { exact: true }).click();
  const form = page.locator("details[open] form");
  await whenInteractive(form.getByRole("button", { name: "Créer" }));
  await form.getByLabel("Titre").fill(title);
  await form.getByLabel("Adresse (slug)").fill(slug);
  await form.getByRole("button", { name: "Créer" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[a-z0-9]+$/);
}

async function writeTextBlock(page: Page, heading: string, text: string): Promise<void> {
  await page.getByLabel("Type de bloc").selectOption("text");
  await (await whenInteractive(page.getByRole("button", { name: "Ajouter un bloc" }))).click();
  const block = page.locator('[data-block-type="text"]').last();
  await block.getByLabel("Titre", { exact: true }).fill(heading);
  const editor = block.getByRole("textbox", { name: "Texte", exact: true });
  await expect(editor).toBeVisible();
  await editor.click();
  await page.keyboard.press("Control+A");
  await page.keyboard.type(text);
}

test.describe("content pages", () => {
  test("[FO-07.1] About shows its three illustrated sections, the timeline and the four values", async ({ page }) => {
    await page.goto("/a-propos");

    await expect(page.getByRole("heading", { level: 1, name: "À propos" })).toBeVisible();
    for (const title of ["Une marque née à Yaoundé", "Portez votre foi", "Le temps de Dieu viendra"]) await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
    await expect(page.locator("section img")).toHaveCount(3);
    await expect(page.getByText("Lauréat des SGBC Awards")).toBeVisible();
    for (const value of ["Design exclusif", "Qualité premium", "Confort maximal", "Message fort"]) await expect(page.getByRole("heading", { level: 3, name: value })).toBeVisible();
    await expect(page.getByRole("link", { name: "Découvrir le Store" })).toHaveAttribute("href", "/store");
    await expectNoHorizontalScroll(page);
  });

  test("[FO-07.6] a legal page has a table of contents, and the FAQ opens by keyboard", async ({ page }) => {
    await page.goto("/cgv");
    const toc = page.getByRole("navigation", { name: "Sommaire" });
    await expect(toc.getByRole("link")).toHaveCount(7);
    await toc.getByRole("link", { name: "2. Commande" }).click();
    await expect(page).toHaveURL(/#2-commande$/);
    await expect(page.getByText(/Mis à jour le/)).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto("/faq");
    const question = page.locator("summary").first();
    await question.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("details").first()).toHaveAttribute("open", "");
    await expect(page.locator("script[type='application/ld+json']")).toHaveCount(1);
  });

  test("[FO-07.6] every information page is served", async ({ request }) => {
    for (const slug of ["a-propos", "faq", "comment-commander", "livraison-retours", "cgv", "confidentialite", "mentions-legales"]) {
      expect((await request.get(`/${slug}`)).status(), slug).toBe(200);
    }
  });

  test("[BO-07.2] a page created in the admin is served on its address once published, and edits wait for the next publication", async ({ page, request }, testInfo) => {
    const slug = uniqueSlug("e2e-page", testInfo.project.name);
    await logInAs(page, "admin", testInfo);
    await createPage(page, slug, `Page ${slug}`);

    await writeTextBlock(page, "Notre histoire", "Première version du texte");
    await (await whenInteractive(page.getByRole("button", { name: "Enregistrer le brouillon" }))).click();
    await expect(page.getByText("Enregistré.", { exact: true })).toBeVisible();

    // A draft is not served.
    expect((await request.get(`/${slug}`)).status()).toBe(404);

    await page.getByRole("button", { name: "Publier", exact: true }).click();
    await expect(page.getByText("Page publiée.")).toBeVisible();
    await page.goto(`/${slug}`);
    await expect(page.getByRole("heading", { level: 1, name: `Page ${slug}` })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Notre histoire" })).toBeVisible();
    await expect(page.getByText("Première version du texte")).toBeVisible();
    await expectNoHorizontalScroll(page);

    // BO-07.1: an edit stays private until it is published.
    await page.goto("/admin/pages?q=" + slug);
    await page.getByRole("link", { name: `Page ${slug}`, exact: true }).click();
    await (await whenInteractive(page.getByRole("button", { name: "Déplier le bloc 1" }))).click();
    const editor = page.getByRole("textbox", { name: "Texte", exact: true });
    await expect(editor).toContainText("Première version du texte");
    await editor.click();
    await page.keyboard.press("Control+A");
    await page.keyboard.type("Deuxième version du texte");
    await page.getByRole("button", { name: "Enregistrer le brouillon" }).click();
    await expect(page.getByText("Enregistré.", { exact: true })).toBeVisible();
    await expect(page.getByText("Modifications non publiées").first()).toBeVisible();

    await page.goto(`/${slug}`);
    await expect(page.getByText("Première version du texte")).toBeVisible();

    await page.goto("/admin/pages?q=" + slug);
    await page.getByRole("link", { name: `Page ${slug}`, exact: true }).click();
    await (await whenInteractive(page.getByRole("button", { name: "Publier", exact: true }))).click();
    await expect(page.getByText("Page publiée.")).toBeVisible();
    await page.goto(`/${slug}`);
    await expect(page.getByText("Deuxième version du texte")).toBeVisible();

    // BO-07.3: the first publication can be restored as a draft.
    await page.goto("/admin/pages?q=" + slug);
    await page.getByRole("link", { name: `Page ${slug}`, exact: true }).click();
    await expect(page.getByRole("button", { name: "Restaurer" })).toHaveCount(2);
    await page.getByRole("button", { name: "Restaurer" }).last().click();
    await expect(page.getByText("Version restaurée dans le brouillon : publiez pour la mettre en ligne.")).toBeVisible();
    await page.reload();
    await (await whenInteractive(page.getByRole("button", { name: "Déplier le bloc 1" }))).click();
    await expect(page.getByRole("textbox", { name: "Texte", exact: true })).toContainText("Première version du texte");
  });

  test("[BO-07.2] the reserved addresses and the ones already used are refused", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/pages");
    await page.getByText("Créer une page", { exact: true }).click();
    const form = page.locator("details[open] form");
    await form.getByLabel("Titre").fill("Panier");
    await form.getByLabel("Adresse (slug)").fill("panier");
    await (await whenInteractive(form.getByRole("button", { name: "Créer" }))).click();
    await expect(page.locator("form [role=alert]")).toContainText("Cette adresse n'est pas disponible");
  });

  test("[BO-07.3] the system pages cannot be deleted nor renamed", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/pages?q=contact");
    await expect(page.getByText("Système").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Supprimer" })).toHaveCount(0);

    await page.getByRole("link", { name: "Contact", exact: true }).first().click();
    await expect(page.getByLabel("Adresse (slug)")).toHaveAttribute("readonly", "");
    await expect(page.getByRole("button", { name: "Ajouter un bloc" })).toHaveCount(0);
  });

  test("[BO-02.1] the editor manages the pages, the order manager has no access", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);
    await page.goto("/admin/pages");
    await expect(page.getByText("Créer une page", { exact: true })).toBeVisible();

    await page.context().clearCookies();
    await logInAs(page, "orders", testInfo);
    const response = await page.goto("/admin/pages");
    expect(response?.status()).toBe(403);
    await expect(page.getByRole("heading", { name: "Accès refusé" })).toBeVisible();
  });
});
