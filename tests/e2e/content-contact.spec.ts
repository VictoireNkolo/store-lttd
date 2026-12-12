import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { baseOrigin } from "./support/content-db";
import { uniqueSuffix } from "./support/db";

const WHATSAPP = /^https:\/\/wa\.me\/237679175746\?text=/;

test.describe("contact page", () => {
  test.beforeEach(async ({ page }) => {
    // The tests never reach WhatsApp: the address is answered locally.
    await page.route("https://wa.me/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<h1>WhatsApp</h1>" }));
  });

  test("[FO-07.5] the fields are validated before anything is sent", async ({ page }) => {
    await page.goto("/contact");
    await expectNoHorizontalScroll(page);
    await (await whenInteractive(page.getByRole("button", { name: "Continuer sur WhatsApp" }))).click();

    await expect(page.getByText("Votre nom doit contenir entre 2 et 80 caractères.")).toBeVisible();
    await expect(page.getByText("Votre message doit contenir entre 10 et 1 000 caractères.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Aperçu de votre message" })).toHaveCount(0);

    await page.getByLabel("Message", { exact: true }).fill("Court");
    await expect(page.getByText("5 / 1000")).toBeVisible();
  });

  test("[FO-07.5] the preview, the recording, then the 3 second screen with the exact WhatsApp message", async ({ page }, testInfo) => {
    const suffix = uniqueSuffix(testInfo.project.name);
    await page.goto("/contact");
    await (await whenInteractive(page.getByRole("button", { name: "Continuer sur WhatsApp" }))).click();
    await page.getByLabel("Nom", { exact: true }).fill(`Visiteur ${suffix}`);
    await page.getByLabel("Objet").selectOption("Question sur un produit");
    await page.getByLabel("Message", { exact: true }).fill(`Le hoodie Bandeau existe-t-il en XXXL ? ${suffix}`);
    await page.getByRole("button", { name: "Continuer sur WhatsApp" }).click();

    await expect(page.getByRole("heading", { name: "Aperçu de votre message" })).toBeVisible();
    await expect(page.locator("pre")).toContainText("Objet : Question sur un produit");
    await expectNoHorizontalScroll(page);

    const opened = page.waitForRequest(WHATSAPP, { timeout: 15_000 });
    await page.getByRole("button", { name: "Confirmer" }).click();

    await expect(page.getByText(/Redirection vers WhatsApp dans \d s/)).toBeVisible();
    const reference = (await page.getByText(/enregistré sous la référence MSG-\d{6}-\d{4}/).textContent())?.match(/MSG-\d{6}-\d{4}/)?.[0] ?? "";
    expect(reference).toMatch(/^MSG-/);
    await expect(page.getByRole("link", { name: "Ouvrir maintenant" })).toHaveAttribute("href", WHATSAPP);
    const href = (await page.getByRole("link", { name: "Ouvrir maintenant" }).getAttribute("href")) ?? "";
    const message = decodeURIComponent(href.split("?text=")[1] ?? "");
    expect(message).toBe(
      ["Bonjour LTDD,", "", `Nom : Visiteur ${suffix}`, "Objet : Question sur un produit", "", `Le hoodie Bandeau existe-t-il en XXXL ? ${suffix}`, "", "(Message envoyé depuis la page Contact du site)", `Réf. : ${reference}`].join("\n"),
    );

    await opened;

    await logInAs(page, "admin", testInfo);
    await page.goto(`/admin/messages?q=${suffix}`);
    const panel = page.locator("details").filter({ hasText: `Visiteur ${suffix}` });
    await expect(panel).toHaveCount(1);
    await expect(panel).toContainText("Question sur un produit");
    await panel.locator("summary").click();
    await expect(panel).toContainText(reference);
  });

  test("[FO-07.5] cancelling goes back to the filled form, and confirming again does not create a second message", async ({ page }, testInfo) => {
    const suffix = uniqueSuffix(testInfo.project.name);
    await page.goto("/contact");
    await (await whenInteractive(page.getByRole("button", { name: "Continuer sur WhatsApp" }))).click();
    await page.getByLabel("Nom", { exact: true }).fill(`Annulation ${suffix}`);
    await page.getByLabel("Message", { exact: true }).fill(`Un message à ne pas dupliquer ${suffix}`);
    await page.getByRole("button", { name: "Continuer sur WhatsApp" }).click();
    await page.getByRole("button", { name: "Confirmer" }).click();
    await expect(page.getByText(/Redirection vers WhatsApp dans/)).toBeVisible();

    await page.getByRole("button", { name: "Annuler" }).click();
    await expect(page.getByLabel("Nom", { exact: true })).toHaveValue(`Annulation ${suffix}`);
    await page.getByRole("button", { name: "Continuer sur WhatsApp" }).click();
    await page.getByRole("button", { name: "Confirmer" }).click();
    await expect(page.getByText(/enregistré sous la référence/)).toBeVisible();
    await page.getByRole("button", { name: "Annuler" }).click();

    await logInAs(page, "admin", testInfo);
    await page.goto(`/admin/messages?q=${suffix}`);
    await expect(page.locator("details").filter({ hasText: `Annulation ${suffix}` })).toHaveCount(1);
  });

  test("[FO-07.5] ?objet= preselects a subject of the list, and anything else goes to the free field", async ({ page }) => {
    await page.goto("/contact?objet=Devenir%20partenaire");
    await expect(page.getByLabel("Objet")).toHaveValue("Devenir partenaire");

    await page.goto("/contact?objet=Devenir%20ambassadeur");
    await expect(page.getByLabel("Objet")).toHaveValue("Devenir ambassadeur");

    await page.goto("/contact?objet=Sujet%20inconnu");
    await expect(page.getByLabel("Objet")).toHaveValue("Autre demande");
    await expect(page.getByLabel("Précisez votre demande")).toHaveValue("Sujet inconnu");
  });

  test("[FO-07.5] the page shows the contact details and the direct WhatsApp link of the settings", async ({ page }) => {
    await page.goto("/contact");
    await expect(page.getByRole("link", { name: "Écrire directement sur WhatsApp" })).toHaveAttribute("href", WHATSAPP);
    await expect(page.getByRole("heading", { name: "Nos coordonnées" })).toBeVisible();
  });
});

test.describe("messages in the admin", () => {
  async function sendMessage(page: Page, suffix: string, subject: string): Promise<void> {
    const response = await page.request.post("/api/contact", {
      headers: { Origin: baseOrigin() },
      data: { name: `Message ${suffix}`, subject, message: `Un message de test ${suffix}`, source: "partenaires", idempotencyKey: `e2e-${suffix}`.slice(0, 60), website: "" },
    });
    expect(response.status()).toBe(200);
  }

  test("[BO-09.6] the order manager sees the subject, filters on it, marks the message handled and archives it", async ({ page }, testInfo) => {
    const suffix = uniqueSuffix(testInfo.project.name);
    await page.goto("/contact");
    await sendMessage(page, suffix, "Devenir partenaire");
    await logInAs(page, "orders", testInfo);

    await page.goto(`/admin/messages?objet=${encodeURIComponent("Devenir partenaire")}&q=${suffix}`);
    const panel = page.locator("details").filter({ hasText: `Message ${suffix}` });
    await expect(panel).toHaveCount(1);
    await expect(panel).toContainText("Devenir partenaire");
    await expect(panel).toContainText("Transmis");
    await expectNoHorizontalScroll(page);

    await panel.locator("summary").click();
    await (await whenInteractive(panel.getByRole("button", { name: "Marquer comme traité" }))).click();
    await expect(page.getByText("Message marqué comme traité.")).toBeVisible();
    await page.reload();
    await expect(page.locator("details").filter({ hasText: `Message ${suffix}` })).toContainText("Traité");

    await page.goto(`/admin/messages?statut=submitted&q=${suffix}`);
    await expect(page.locator("details").filter({ hasText: `Message ${suffix}` })).toHaveCount(0);

    await page.goto(`/admin/messages?q=${suffix}`);
    const again = page.locator("details").filter({ hasText: `Message ${suffix}` });
    await again.locator("summary").click();
    await (await whenInteractive(again.getByRole("button", { name: "Archiver" }))).click();
    await expect(page.getByText("Message archivé.")).toBeVisible();
  });

  test("[BO-02.1] the editor has no access to the messages", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);
    const response = await page.goto("/admin/messages");
    expect(response?.status()).toBe(403);
    await expect(page.getByRole("heading", { name: "Accès refusé" })).toBeVisible();
  });

  test("the public endpoint refuses a request from another origin and an invalid message", async ({ request }) => {
    const body = { name: "A", subject: "x", message: "trop court", source: "contact", idempotencyKey: "e2e-invalid-key", website: "" };
    expect((await request.post("/api/contact", { headers: { Origin: "https://evil.example" }, data: body })).status()).toBe(403);
    expect((await request.post("/api/contact", { data: body })).status()).toBe(403);
    const sameOrigin = await request.post("/api/contact", { headers: { Origin: baseOrigin() }, data: body });
    expect(sameOrigin.status()).toBe(422);
  });
});
