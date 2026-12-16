import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { anyMediaIds, baseOrigin, uniqueSlug, withTestDatabase } from "./support/content-db";

async function pickMedia(page: Page, group: Locator, fileName: string): Promise<void> {
  await group.getByRole("button", { name: /Choisir dans la médiathèque|Modifier la sélection/ }).click();
  const picker = page.getByRole("dialog", { name: "Médiathèque" });
  await picker.getByRole("searchbox", { name: "Rechercher" }).fill(fileName);
  await picker.getByRole("button", { name: new RegExp(`Sélectionner ${fileName.replace(".", "\\.")}`) }).click();
  await picker.getByRole("button", { name: "Valider la sélection" }).click();
  await expect(picker).toBeHidden();
}

async function openCreateForm(page: Page): Promise<Locator> {
  await page.goto("/admin/ambassadeurs");
  await page.getByText("Ajouter un ambassadeur", { exact: true }).click();
  const form = page.locator("details[open] form");
  await whenInteractive(form.getByRole("button", { name: "Créer" }));
  return form;
}

test.describe("brand ambassadors", () => {
  test("[BO-06.5] an ambassador cannot be published without the agreement date and document", async ({ page }, testInfo) => {
    const slug = uniqueSlug("e2e-amb", testInfo.project.name);
    await logInAs(page, "admin", testInfo);
    const form = await openCreateForm(page);
    await form.getByLabel(/^Nom/).fill(`Ambassadeur ${slug}`);
    await form.getByLabel(/^Adresse \(slug\)/).first().fill(slug);
    await pickMedia(page, form.getByRole("group", { name: "Portrait" }), "tshirt4.jpg");
    await form.getByLabel("Statut").selectOption("published");
    await form.getByRole("button", { name: "Créer" }).click();

    await expect(form.locator("[role=alert]")).toContainText("Publication impossible : la date de l'accord et le document justificatif sont obligatoires.");

    // As a draft it is accepted, and it never reaches the storefront.
    await form.getByLabel("Statut").selectOption("draft");
    await form.getByRole("button", { name: "Créer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Enregistré." })).toBeVisible();
    await page.goto("/ambassadeurs");
    await expect(page.getByText(`Ambassadeur ${slug}`)).toHaveCount(0);
  });

  test("[BO-06.5] the consent is a signed PDF, kept in the private folder: never served, never listed, downloadable by the team only", async ({ page, request }, testInfo) => {
    const slug = uniqueSlug("e2e-pdf", testInfo.project.name);
    await logInAs(page, "admin", testInfo);
    const form = await openCreateForm(page);
    await form.getByLabel(/^Nom/).fill(`Ambassadeur ${slug}`);
    await form.getByLabel(/^Adresse \(slug\)/).first().fill(slug);
    await pickMedia(page, form.getByRole("group", { name: "Portrait" }), "tshirt4.jpg");

    // A photo is refused before it is sent; the signed PDF is accepted.
    const picker = form.getByLabel("Document de consentement (PDF signé)");
    await picker.setInputFiles({ name: "scan.png", mimeType: "image/png", buffer: Buffer.from("not a pdf") });
    await expect(form.getByText("le consentement est un document PDF")).toBeVisible();
    await picker.setInputFiles({ name: `accord-${slug}.pdf`, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 accord signé") });
    await expect(form.getByText("Document téléversé.")).toBeVisible();
    await expect(form.getByRole("link", { name: `Télécharger accord-${slug}.pdf` })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await form.getByRole("button", { name: "Créer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Enregistré." })).toBeVisible();

    const documentId = await withTestDatabase(async (prisma) => (await prisma.ambassador.findFirstOrThrow({ where: { slug } })).consentDocumentId);
    expect(documentId).toBeTruthy();

    // Never served publicly, never listed by the library.
    expect((await request.get(`/medias/${documentId}/1/original.pdf`)).status()).toBe(404);
    const listed = (await (await page.request.get(`/api/media?q=accord-${slug}`)).json()) as { items: unknown[] };
    expect(listed.items).toHaveLength(0);

    // The team downloads it; a visitor and a role without the ambassadors permission cannot.
    const download = await page.request.get(`/api/media/private/consents/${documentId}`);
    expect(download.status()).toBe(200);
    expect(download.headers()["content-type"]).toBe("application/pdf");
    expect(download.headers()["content-disposition"]).toContain("attachment");
    expect(download.headers()["cache-control"]).toContain("no-store");
    expect(await download.text()).toContain("accord signé");
    expect((await request.get(`/api/media/private/consents/${documentId}`)).status()).toBe(401);

    await page.context().clearCookies();
    await logInAs(page, "orders", testInfo);
    expect((await page.request.get(`/api/media/private/consents/${documentId}`)).status()).toBe(403);
    expect((await page.request.post("/api/media/private/consents", { headers: { origin: baseOrigin() }, multipart: { file: { name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") } } })).status()).toBe(403);
  });

  test("[BO-06.5] an ambassador whose document is not a private PDF is flagged 'consentement à régulariser', and the page still displays", async ({ page }, testInfo) => {
    const slug = uniqueSlug("e2e-legacy", testInfo.project.name);
    const [portraitId, documentId] = await anyMediaIds(2);
    await withTestDatabase((prisma) => prisma.ambassador.create({ data: { slug, name: `Ancien ${slug}`, portraitId, consentDocumentId: documentId, status: "draft" } }));

    await logInAs(page, "admin", testInfo);
    await page.goto(`/admin/ambassadeurs?q=${slug}`);
    const row = page.locator("details").filter({ hasText: `Ancien ${slug}` });
    await expect(row).toContainText("Consentement à régulariser");
    await row.locator("summary").click();
    await expect(row.getByRole("alert").filter({ hasText: "Téléversez le PDF signé" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("[FO-07.2] a profile with valid rights is shown, one whose rights ended is not, on the page and in the product slot", async ({ page, request }, testInfo) => {
    const valid = uniqueSlug("e2e-valid", testInfo.project.name);
    const expired = uniqueSlug("e2e-expired", testInfo.project.name);
    const [portraitId, documentId] = await anyMediaIds(2);
    await withTestDatabase(async (prisma) => {
      const common = { portraitId, consentDocumentId: documentId, status: "published" as const, consentDate: new Date("2020-01-01T00:00:00Z") };
      await prisma.ambassador.create({ data: { ...common, slug: valid, name: `Valide ${valid}`, consentEndDate: new Date("2099-01-01T00:00:00Z") } });
      await prisma.ambassador.create({ data: { ...common, slug: expired, name: `Expiré ${expired}`, consentEndDate: new Date("2021-01-01T00:00:00Z") } });
    });

    await page.goto("/ambassadeurs");
    await expect(page.getByText(`Valide ${valid}`)).toBeVisible();
    await expect(page.getByText(`Expiré ${expired}`)).toHaveCount(0);
    expect((await request.get("/ambassadeurs")).status()).toBe(200);
    await expectNoHorizontalScroll(page);

    await page.goto(`/ambassadeurs#${valid}`);
    await expect(page.locator(`details#${valid}`)).toHaveAttribute("open", "");

    await logInAs(page, "admin", testInfo);
    await page.goto(`/admin/ambassadeurs?q=${expired}`);
    await expect(page.locator("details").filter({ hasText: `Expiré ${expired}` })).toContainText("Droits expirés");
  });

  test("[FO-07.2] the 'Devenir ambassadeur' block leads to the contact form with the subject filled in", async ({ page }) => {
    await page.goto("/ambassadeurs");
    await page.locator("#devenir").getByRole("link", { name: "Devenir ambassadeur" }).click();
    await expect(page.getByLabel("Objet")).toHaveValue("Devenir ambassadeur");
  });

  test("[BO-02.1] the order manager has no access to the ambassadors", async ({ page }, testInfo) => {
    await logInAs(page, "orders", testInfo);
    const response = await page.goto("/admin/ambassadeurs");
    expect(response?.status()).toBe(403);
  });
});
