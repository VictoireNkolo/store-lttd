import { expect, test, type TestInfo } from "@playwright/test";
import sharp from "sharp";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { withTestDatabase } from "./support/content-db";
import { captureServerAction, replayServerAction } from "./support/server-actions";

const stamp = (testInfo: TestInfo) => `${testInfo.project.name === "mobile-390" ? "m" : "d"}${Date.now().toString().slice(-8)}${Math.floor(Math.random() * 90 + 10)}`;

// A real 400 × 200 picture: large enough for a crop of at least 32 px on each side.
const picture = () => sharp({ create: { width: 400, height: 200, channels: 3, background: { r: 200, g: 30, b: 30 } } }).png().toBuffer();

test.describe("manual rectangle crop of the media library (decision of 17 Dec 2026)", () => {
  test("[BO-07.9] the area is chosen with the keyboard, the pointer and typed values, applied (files regenerated, original kept) and cancelled", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const name = `crop-${stamp(testInfo)}.png`;
    await page.goto("/admin/medias");
    await page.getByLabel("Dossier de destination").selectOption("products");
    await (await whenInteractive(page.locator("input[type=file]").first())).setInputFiles({ name, mimeType: "image/png", buffer: await picture() });
    await expect(page.getByText(`${name} : ajouté.`)).toBeVisible({ timeout: 20_000 });
    await page.getByRole("searchbox", { name: "Rechercher" }).fill(name);
    await page.getByRole("button", { name: "Filtrer" }).click();
    await page.getByRole("link", { name: `Ouvrir ${name}` }).click();
    const id = page.url().split("/").at(-1) as string;

    const editor = page.getByTestId("media-crop");
    await expect(editor.getByText("Aucun recadrage : les fichiers sont produits à partir de l'image entière.")).toBeVisible();
    const apply = editor.getByRole("button", { name: "Appliquer le recadrage" });
    await expect(apply).toBeEnabled();
    // Product photos start from the 4:5 of the product sheet: 40 % of the width of a 2:1 picture, centred.
    await expect(editor.getByLabel("Proportions")).toHaveValue("product");
    await expect(editor.getByLabel("Largeur (%)")).toHaveValue("40");
    await expectNoHorizontalScroll(page);

    const area = editor.getByRole("group", { name: "Zone de recadrage" });
    await area.focus();
    for (let step = 0; step < 5; step += 1) await page.keyboard.press("ArrowRight");
    await expect(editor.getByLabel("Gauche (%)")).toHaveValue("35");

    const box = await area.boundingBox();
    if (!box) throw new Error("The crop area is not displayed.");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - box.width, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(editor.getByLabel("Gauche (%)")).not.toHaveValue("35");

    await editor.getByLabel("Gauche (%)").fill("35");
    await editor.getByLabel("Largeur (%)").fill("20");
    await expect(editor.getByLabel("Hauteur (%)")).toHaveValue("50");
    await apply.click();
    await expect(editor.getByText("Recadrage appliqué : les formats ont été régénérés.")).toBeVisible();
    await expect(editor.getByText("Recadrage en cours : les fichiers sont produits à partir de la zone retenue.")).toBeVisible();
    const stored = await withTestDatabase((prisma) => prisma.media.findUniqueOrThrow({ where: { id }, select: { cropLeft: true, cropTop: true, cropWidth: true, cropHeight: true, width: true, height: true, revision: true } }));
    expect(stored).toMatchObject({ cropLeft: 3500, cropWidth: 2000, cropHeight: 5000, width: 80, height: 100, revision: 2 });
    const largest = await page.request.get(`/medias/${id}/2/w1920.webp`);
    expect((await sharp(await largest.body()).metadata())).toMatchObject({ width: 80, height: 100 });
    expect((await page.request.get(`/api/media/${id}/source`)).status()).toBe(200);
    // Opened again, the saved 80 × 100 area keeps its 4:5 instead of falling back to free proportions.
    await page.reload();
    await expect(editor.getByLabel("Proportions")).toHaveValue("product");
    await expect(editor.getByLabel("Largeur (%)")).toHaveValue("20");
    await expectNoHorizontalScroll(page);

    await editor.getByRole("button", { name: "Annuler le recadrage" }).click();
    await expect(editor.getByText("Recadrage annulé : les formats sont produits à partir de l'image entière.")).toBeVisible();
    await expect.poll(async () => withTestDatabase((prisma) => prisma.media.findUniqueOrThrow({ where: { id }, select: { cropLeft: true, width: true } }))).toEqual({ cropLeft: null, width: 400 });
  });

  test("[BO-07.9] [BO-02.1] without a session the original is refused; the order manager, who reads the library, has no crop editor and the server refuses its crop", async ({ page, browser }, testInfo) => {
    const media = await withTestDatabase((prisma) => prisma.media.findFirstOrThrow({ where: { mime: { in: ["image/jpeg", "image/png", "image/webp"] }, folder: "products" }, select: { id: true } }));
    expect((await page.request.get(`/api/media/${media.id}/source`)).status()).toBe(401);

    await logInAs(page, "orders", testInfo);
    await page.goto(`/admin/medias/${media.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByTestId("media-crop")).toHaveCount(0);

    // The crop the Super administrator would send, replayed with the order manager's session: refused, nothing changes.
    const adminContext = await browser.newContext({ ...testInfo.project.use });
    const admin = await adminContext.newPage();
    await logInAs(admin, "admin", testInfo);
    await admin.goto(`/admin/medias/${media.id}`);
    const apply = await whenInteractive(admin.getByTestId("media-crop").getByRole("button", { name: "Appliquer le recadrage" }));
    await expect(apply).toBeEnabled();
    const before = await withTestDatabase((prisma) => prisma.media.findUniqueOrThrow({ where: { id: media.id }, select: { revision: true, cropLeft: true } }));
    const action = await captureServerAction(admin, () => apply.click());
    await adminContext.close();

    expect((await replayServerAction(page, action)).status()).toBe(403);
    expect(await withTestDatabase((prisma) => prisma.media.findUniqueOrThrow({ where: { id: media.id }, select: { revision: true, cropLeft: true } }))).toEqual(before);
  });
});
