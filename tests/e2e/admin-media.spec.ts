import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";

// A real 1 x 1 PNG: the server decodes it with sharp.
const PNG_1X1 = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

const stamp = (testInfo: TestInfo) => `${testInfo.project.name === "mobile-390" ? "m" : "d"}${Date.now().toString().slice(-8)}${Math.floor(Math.random() * 90 + 10)}`;

async function uploadFiles(page: Page, files: { name: string; mimeType: string; buffer: Buffer }[]) {
  await page.getByLabel("Dossier de destination").selectOption("products");
  await (await whenInteractive(page.locator("input[type=file]").first())).setInputFiles(files);
}

async function openMedia(page: Page, fileName: string) {
  await page.goto("/admin/medias");
  await page.getByRole("searchbox", { name: "Rechercher" }).fill(fileName);
  await page.getByRole("button", { name: "Filtrer" }).click();
  await page.getByRole("link", { name: `Ouvrir ${fileName}` }).click();
  await expect(page.getByRole("heading", { level: 1, name: fileName })).toBeVisible();
}

test.describe("admin media library", () => {
  test("[BO-02.1] the order manager reads the library but can neither upload nor write through the API", async ({ page }, testInfo) => {
    await logInAs(page, "orders", testInfo);

    await page.goto("/admin/medias");
    await expect(page.getByRole("heading", { name: "Médiathèque", level: 1 })).toBeVisible();
    await expect(page.getByText("Consultation seule : votre rôle ne permet pas de modifier ce module.")).toBeVisible();
    await expect(page.locator("input[type=file]")).toHaveCount(0);
    await expectNoHorizontalScroll(page);

    const origin = new URL(page.url()).origin;
    const read = await page.request.get("/api/media?page=1");
    const write = await page.request.post("/api/media", { headers: { Origin: origin }, multipart: { file: { name: "a.png", mimeType: "image/png", buffer: PNG_1X1 }, folder: "products" } });
    expect(read.status()).toBe(200);
    expect(write.status()).toBe(403);
  });

  test("[BO-02.1] the API refuses a write without session and a write from another origin", async ({ page, request }, testInfo) => {
    const anonymous = await request.post("/api/media", { headers: { Origin: "http://localhost" }, multipart: { file: { name: "a.png", mimeType: "image/png", buffer: PNG_1X1 } } });
    expect([401, 403]).toContain(anonymous.status());

    await logInAs(page, "admin", testInfo);
    const crossSite = await page.request.post("/api/media", { headers: { Origin: "https://evil.example" }, multipart: { file: { name: "a.png", mimeType: "image/png", buffer: PNG_1X1 } } });
    expect(crossSite.status()).toBe(403);
  });

  test("[BO-07 §5] uploads files by the media screen, with the menu entry, search and a missing-alt flag", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const name = `e2e-${stamp(testInfo)}.png`;

    await expect(page.locator('a[href="/admin/medias"]').first()).toBeAttached();
    await page.goto("/admin/medias");
    await expect(page.getByRole("heading", { name: "Médiathèque", level: 1 })).toBeVisible();
    await expectNoHorizontalScroll(page);

    await uploadFiles(page, [{ name, mimeType: "image/png", buffer: PNG_1X1 }]);
    await expect(page.getByText(`${name} : ajouté.`)).toBeVisible({ timeout: 20_000 });

    await page.getByRole("searchbox", { name: "Rechercher" }).fill(name);
    await page.getByRole("button", { name: "Filtrer" }).click();
    await expect(page.getByText("1 fichier(s)")).toBeVisible();
    await expect(page.getByRole("link", { name: `Ouvrir ${name}` })).toBeVisible();
    await expect(page.getByText("Texte alternatif manquant")).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("[BO-07.6] a file over 5 MB and a file of a type that is not allowed are refused, each with its reason", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/medias");
    const png = Buffer.concat([PNG_1X1.subarray(0, 33), Buffer.alloc(5 * 1024 * 1024 + 2048)]);
    const name = stamp(testInfo);

    await uploadFiles(page, [
      { name: `gros-${name}.png`, mimeType: "image/png", buffer: png },
      { name: `faux-${name}.jpg`, mimeType: "image/jpeg", buffer: Buffer.from("MZ not an image at all, just text") },
      { name: `script-${name}.svg`, mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><g></svg>') },
    ]);

    await expect(page.getByText(`gros-${name}.png : refusé. Le fichier dépasse 5 Mo.`)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(`faux-${name}.jpg : refusé. Ce type de fichier n’est pas autorisé`)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(`script-${name}.svg : refusé.`)).toBeVisible({ timeout: 20_000 });
    await page.getByRole("searchbox", { name: "Rechercher" }).fill(name);
    await page.getByRole("button", { name: "Filtrer" }).click();
    await expect(page.getByText("0 fichier(s)")).toBeVisible();
  });

  test("[BO-07 §5] the alternative text is mandatory, the focal point is saved and the file is served with safe headers", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const name = `e2e-${stamp(testInfo)}.png`;
    await page.goto("/admin/medias");
    await uploadFiles(page, [{ name, mimeType: "image/png", buffer: PNG_1X1 }]);
    await expect(page.getByText(`${name} : ajouté.`)).toBeVisible({ timeout: 20_000 });
    await openMedia(page, name);
    await expectNoHorizontalScroll(page);

    await whenInteractive(page.getByRole("button", { name: "Enregistrer", exact: true }));
    await page.getByLabel("Texte alternatif").fill("");
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(page.getByText("Le texte alternatif est obligatoire.").first()).toBeVisible();

    await page.getByLabel("Texte alternatif").fill("Pixel de test");
    await page.getByLabel("Point focal, horizontal (%)").fill("20");
    await page.getByLabel("Point focal, vertical (%)").fill("80");
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(page.getByText("Enregistré.", { exact: true })).toBeVisible();

    await page.reload();
    await expect(page.getByLabel("Texte alternatif")).toHaveValue("Pixel de test");
    await expect(page.getByLabel("Point focal, horizontal (%)")).toHaveValue("20");
    await expect(page.getByLabel("Point focal, vertical (%)")).toHaveValue("80");
    await expect(page.getByText("Ce média n’est utilisé nulle part : il peut être supprimé.")).toBeVisible();

    const src = await page.locator("main img").first().getAttribute("src");
    expect(src).toMatch(/^\/medias\/[\w-]+\/\d+\/w\d+\.webp$/);
    const file = await page.request.get(src ?? "");
    expect(file.status()).toBe(200);
    expect(file.headers()["content-type"]).toBe("image/webp");
    expect(file.headers()["cache-control"]).toContain("immutable");
    expect(file.headers()["x-content-type-options"]).toBe("nosniff");
    const privateOriginal = await page.request.get((src ?? "").replace(/w\d+\.webp$/, "original.png"));
    expect(privateOriginal.status()).toBe(404);
    expect((await page.request.get((src ?? "").replace(/\/\d+\/w\d+\.webp$/, "/1/..%2F..%2Fw480.webp"))).status()).toBe(404);
  });

  test("[BO-07.6] a media that is used cannot be deleted and the message lists where it is used", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await openMedia(page, "tshirt1.jpg");

    await expect(page.getByRole("heading", { name: "Utilisé par" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Produit : T-shirt Main du Temps" }).first()).toBeVisible();

    await (await whenInteractive(page.getByRole("button", { name: "Supprimer ce média" }))).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer ce média" }).click();

    await expect(page.getByText("Suppression impossible : ce média est utilisé par les contenus ci-dessous.")).toBeVisible();
    await expect(page.getByRole("list").filter({ hasText: "photos par couleur" }).last()).toContainText("T-shirt Main du Temps");
    await expectNoHorizontalScroll(page);

    await page.goto("/admin/medias?q=tshirt1.jpg");
    await expect(page.getByRole("link", { name: "Ouvrir tshirt1.jpg" })).toBeVisible();
  });

  test("[BO-07.6] an unused media is deleted, replacing its file keeps the same address of the media", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const name = `e2e-${stamp(testInfo)}.png`;
    await page.goto("/admin/medias");
    await uploadFiles(page, [{ name, mimeType: "image/png", buffer: PNG_1X1 }]);
    await expect(page.getByText(`${name} : ajouté.`)).toBeVisible({ timeout: 20_000 });
    await openMedia(page, name);
    const address = page.url();

    await (await whenInteractive(page.locator("input[type=file]"))).setInputFiles({ name: `remplace-${name}`, mimeType: "image/png", buffer: PNG_1X1 });
    await expect(page.getByText("Fichier remplacé.")).toBeVisible({ timeout: 20_000 });
    expect(page.url()).toBe(address);
    await expect(page.getByRole("heading", { level: 1, name: `remplace-${name}` })).toBeVisible();

    await (await whenInteractive(page.getByRole("button", { name: "Supprimer ce média" }))).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer ce média" }).click();

    await expect(page).toHaveURL(/\/admin\/medias\?supprime=1/);
    await expect(page.getByText("Média supprimé.")).toBeVisible();
    expect((await page.request.get(address)).status()).toBe(404);
  });

  test("[BO-07 §5] the editor manages the media, as the matrix says", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);

    await page.goto("/admin/medias");

    await expect(page.getByText("Consultation seule")).toHaveCount(0);
    await expect(page.locator("input[type=file]").first()).toBeAttached();
  });
});

test.describe("media picker in the product editor", () => {
  async function createProductWithColor(page: Page, testInfo: TestInfo) {
    const suffix = stamp(testInfo).toUpperCase();
    await page.goto("/admin/produits/nouveau");
    await page.getByRole("textbox", { name: "Nom", exact: true }).fill(`Produit photo ${suffix}`);
    await page.getByRole("textbox", { name: "Référence", exact: true }).fill(`E2E-${suffix}`);
    await page.getByLabel("Prix de référence (FCFA)").fill("15000");
    await page.getByRole("checkbox", { name: "Hommes" }).check();
    await page.getByRole("radio", { name: "T-shirts" }).check();
    await (await whenInteractive(page.getByRole("button", { name: "Enregistrer", exact: true }))).click();
    await expect(page).toHaveURL(/\/admin\/produits\/[a-z0-9]+\?cree=1/);

    await expect(page.getByText("Générez d’abord les variantes")).toBeVisible();
    await page.getByRole("checkbox", { name: "Noir" }).check();
    await (await whenInteractive(page.getByRole("button", { name: "Générer les variantes" }))).click();
    await expect(page.getByText("variante(s) créée(s)")).toBeVisible();
    const cell = await whenInteractive(page.getByRole("spinbutton", { name: "Stock Noir M" }));
    await cell.fill("5");
    await cell.blur();
    await expect(page.getByText("Stock enregistré.")).toBeVisible();
    return suffix;
  }

  test("[BO-05.4] a product created in the admin gets photos from the library and can then be published", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await createProductWithColor(page, testInfo);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Photos par couleur" })).toBeVisible();

    await (await whenInteractive(page.getByRole("button", { name: "Publier" }))).click();
    await expect(page.getByText("au moins une image (section « Photos par couleur »)")).toBeVisible();

    await (await whenInteractive(page.getByRole("region", { name: "Photos par couleur" }).getByRole("button", { name: "Choisir dans la médiathèque" }))).click();
    const picker = page.getByRole("dialog", { name: "Médiathèque" });
    await expect(picker).toBeVisible();
    await expectNoHorizontalScroll(page);
    await picker.getByRole("searchbox", { name: "Rechercher" }).fill("tshirt4.jpg");
    await picker.getByRole("button", { name: /Sélectionner tshirt4\.jpg/ }).click();
    await picker.getByRole("button", { name: "Valider la sélection" }).click();
    await expect(picker).toBeHidden();
    await expect(page.getByText("Image principale", { exact: true })).toBeVisible();

    await (await whenInteractive(page.getByRole("button", { name: "Enregistrer les photos" }))).click();
    await expect(page.getByText("Photos enregistrées.")).toBeVisible({ timeout: 15_000 });

    await (await whenInteractive(page.getByRole("button", { name: "Publier" }))).click();
    await expect(page.getByText("Publié sur la vitrine.")).toBeVisible();
  });

  test("[BO-07 §5] a file uploaded from the picker needs its alternative text and is selected at once", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await createProductWithColor(page, testInfo);
    const name = `e2e-picker-${stamp(testInfo)}.png`;

    await (await whenInteractive(page.getByRole("region", { name: "Photos par couleur" }).getByRole("button", { name: "Choisir dans la médiathèque" }))).click();
    const picker = page.getByRole("dialog", { name: "Médiathèque" });
    await picker.getByText("Ajouter un fichier").click();
    await expect(picker.locator("input[type=file]")).toBeDisabled();

    await picker.getByLabel("Texte alternatif du nouveau fichier").fill("Pixel du sélecteur");
    await picker.locator("input[type=file]").setInputFiles({ name, mimeType: "image/png", buffer: PNG_1X1 });
    await expect(picker.getByText(`${name} : ajouté.`)).toBeVisible();
    await expect(picker.getByText("1 sélectionné(s)")).toBeVisible();
    await picker.getByRole("button", { name: "Valider la sélection" }).click();

    await (await whenInteractive(page.getByRole("button", { name: "Enregistrer les photos" }))).click();
    await expect(page.getByText("Photos enregistrées.")).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(page.getByRole("img", { name: "Pixel du sélecteur" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("[BO-07 §5] in the picker, a media without alternative text cannot be chosen", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const name = `e2e-noalt-${stamp(testInfo)}.png`;
    await page.goto("/admin/medias");
    await uploadFiles(page, [{ name, mimeType: "image/png", buffer: PNG_1X1 }]);
    await expect(page.getByText(`${name} : ajouté.`)).toBeVisible({ timeout: 20_000 });
    await createProductWithColor(page, testInfo);

    await (await whenInteractive(page.getByRole("region", { name: "Photos par couleur" }).getByRole("button", { name: "Choisir dans la médiathèque" }))).click();
    const picker = page.getByRole("dialog", { name: "Médiathèque" });
    await picker.getByRole("searchbox", { name: "Rechercher" }).fill(name);

    await expect(picker.getByRole("button", { name: `Sélectionner ${name}` })).toBeDisabled();
    await expect(picker.getByRole("button", { name: `Sélectionner ${name}` }).getByText("Ajoutez d’abord un texte alternatif dans la médiathèque.")).toBeVisible();
    // Chromium only honours Escape after a real user gesture inside the dialog.
    await picker.getByRole("heading", { name: "Médiathèque" }).click();
    await page.keyboard.press("Escape");
    await expect(picker).toBeHidden();
  });
});
