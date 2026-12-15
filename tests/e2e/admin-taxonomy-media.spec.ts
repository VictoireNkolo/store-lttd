import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { uniqueSlug, withTestDatabase } from "./support/content-db";

type Fixture = { suffix: string; typeSlug: string; categoryId: string; brandId: string; seriesId: string; bareMediaId: string; bareName: string };
type Photo = { id: string; originalName: string; alt: string };

// Each project works on its own category, brand and series: the seeded ones stay untouched for the other specs.
async function givenFixture(projectName: string): Promise<Fixture> {
  const suffix = uniqueSlug("e2e-tax", projectName);
  return withTestDatabase(async (prisma) => {
    const type = await prisma.categoryType.findFirstOrThrow({ where: { deletedAt: null }, orderBy: { position: "asc" } });
    const category = await prisma.category.create({ data: { name: `Catégorie ${suffix}`, slug: suffix, typeId: type.id, status: "published", position: 999 } });
    const brand = await prisma.brand.create({ data: { name: `Marque ${suffix}`, slug: suffix, status: "published", position: 999 } });
    const series = await prisma.series.create({ data: { name: `Série ${suffix}`, slug: suffix, brandId: brand.id, status: "published", position: 999 } });
    const bareName = `${suffix}-sans-alt.jpg`;
    const bare = await prisma.media.create({ data: { id: `${suffix}-bare`, originalName: bareName, folder: "series", mime: "image/jpeg", sizeKb: 1, alt: "" } });
    return { suffix, typeSlug: type.slug, categoryId: category.id, brandId: brand.id, seriesId: series.id, bareMediaId: bare.id, bareName };
  });
}

async function removeFixture(fixture: Fixture): Promise<void> {
  await withTestDatabase(async (prisma) => {
    await prisma.series.deleteMany({ where: { id: fixture.seriesId } });
    await prisma.brand.deleteMany({ where: { id: fixture.brandId } });
    await prisma.category.deleteMany({ where: { id: fixture.categoryId } });
    await prisma.media.deleteMany({ where: { id: fixture.bareMediaId } });
  });
}

// A seeded product photo with its alternative text.
async function aPhoto(): Promise<Photo> {
  return withTestDatabase((prisma) =>
    prisma.media.findFirstOrThrow({ where: { folder: "products", mime: "image/jpeg", alt: { not: "" } }, orderBy: { originalName: "asc" }, select: { id: true, originalName: true, alt: true } }),
  );
}

async function storedImages(fixture: Fixture) {
  return withTestDatabase(async (prisma) => ({
    category: await prisma.category.findUniqueOrThrow({ where: { id: fixture.categoryId }, select: { imageId: true, bannerId: true } }),
    brand: await prisma.brand.findUniqueOrThrow({ where: { id: fixture.brandId }, select: { logoLightId: true, logoDarkId: true, bannerId: true } }),
    series: await prisma.series.findUniqueOrThrow({ where: { id: fixture.seriesId }, select: { visualId: true } }),
  }));
}

async function openPanel(page: Page, url: string, name: string): Promise<Locator> {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await (await whenInteractive(page.getByRole("button", { name: `Modifier : ${name}`, exact: true }))).click();
  const panel = page.getByRole("dialog", { name, exact: true });
  await expect(panel).toBeVisible();
  return panel;
}

async function choose(page: Page, field: Locator, photo: Photo): Promise<void> {
  await (await whenInteractive(field.getByRole("button", { name: "Choisir dans la médiathèque" }))).click();
  const picker = page.getByRole("dialog", { name: "Médiathèque" });
  await expect(picker).toBeVisible();
  // The picker opens on the folder of the field; the seeded photo lives in the products folder.
  await picker.getByRole("combobox", { name: "Dossier" }).selectOption("");
  await picker.getByRole("searchbox", { name: "Rechercher" }).fill(photo.originalName);
  await picker.getByRole("button", { name: `Sélectionner ${photo.originalName}` }).click();
  await picker.getByRole("button", { name: "Valider la sélection" }).click();
  await expect(picker).toBeHidden();
  await expect(field.getByText(photo.originalName)).toBeVisible();
}

async function save(panel: Locator): Promise<void> {
  await panel.getByRole("button", { name: "Enregistrer" }).click();
  // The success message is a toast, and the drawer closes once the item is saved.
  await expect(panel.page().getByRole("status").filter({ hasText: "Enregistré." })).toBeVisible({ timeout: 15_000 });
  await expect(panel).toBeHidden();
}

const headerImage = (page: Page, photo: Photo) => page.locator("main header").getByRole("img", { name: photo.alt, exact: true });

test.describe("[BO-05] images of the categories, brands and series", () => {
  let fixture: Fixture;
  let photo: Photo;

  test.beforeEach(async ({ page }, testInfo) => {
    // Two admin round trips and two storefront pages per test.
    test.setTimeout(90_000);
    fixture = await givenFixture(testInfo.project.name);
    photo = await aPhoto();
    await logInAs(page, "admin", testInfo);
  });

  test.afterEach(async () => {
    if (fixture) await removeFixture(fixture);
  });

  test("a category banner and tile are chosen, shown on the category page, then removed", async ({ page }) => {
    const panel = await openPanel(page, "/admin/categories", `Catégorie ${fixture.suffix}`);
    await choose(page, panel.getByRole("group", { name: "Image de tuile (accueil, 4:5)" }), photo);
    await choose(page, panel.getByRole("group", { name: "Bannière de la page (16:9)" }), photo);
    await expectNoHorizontalScroll(page);
    await save(panel);
    expect((await storedImages(fixture)).category).toEqual({ imageId: photo.id, bannerId: photo.id });

    await page.goto(`/store/${fixture.typeSlug}/${fixture.suffix}`);
    await expect(headerImage(page, photo)).toHaveCount(1);

    const again = await openPanel(page, "/admin/categories", `Catégorie ${fixture.suffix}`);
    await (await whenInteractive(again.getByRole("group", { name: "Image de tuile (accueil, 4:5)" }).getByRole("button", { name: `Retirer ${photo.originalName}` }))).click();
    await again.getByRole("group", { name: "Bannière de la page (16:9)" }).getByRole("button", { name: `Retirer ${photo.originalName}` }).click();
    await save(again);
    expect((await storedImages(fixture)).category).toEqual({ imageId: null, bannerId: null });

    await page.goto(`/store/${fixture.typeSlug}/${fixture.suffix}`);
    await expect(page.getByRole("heading", { level: 1, name: `Catégorie ${fixture.suffix}` })).toBeVisible();
    await expect(headerImage(page, photo)).toHaveCount(0);
  });

  test("a brand logo and banner are chosen, shown on the brand page, then removed", async ({ page }) => {
    const panel = await openPanel(page, "/admin/series?onglet=marques", `Marque ${fixture.suffix}`);
    await choose(page, panel.getByRole("group", { name: "Logo pour le thème sombre" }), photo);
    await choose(page, panel.getByRole("group", { name: "Bannière de la page (16:9)" }), photo);
    await expectNoHorizontalScroll(page);
    await save(panel);
    expect((await storedImages(fixture)).brand).toEqual({ logoLightId: null, logoDarkId: photo.id, bannerId: photo.id });

    await page.goto(`/marques/${fixture.suffix}`);
    await expect(headerImage(page, photo)).toHaveCount(2);

    const again = await openPanel(page, "/admin/series?onglet=marques", `Marque ${fixture.suffix}`);
    await (await whenInteractive(again.getByRole("group", { name: "Logo pour le thème sombre" }).getByRole("button", { name: `Retirer ${photo.originalName}` }))).click();
    await save(again);
    expect((await storedImages(fixture)).brand).toEqual({ logoLightId: null, logoDarkId: null, bannerId: photo.id });

    await page.goto(`/marques/${fixture.suffix}`);
    await expect(headerImage(page, photo)).toHaveCount(1);
  });

  test("a series visual is chosen, shown on the series page, then removed", async ({ page }) => {
    const panel = await openPanel(page, "/admin/series", `Série ${fixture.suffix}`);
    await choose(page, panel.getByRole("group", { name: "Visuel de la série (motif)" }), photo);
    await expectNoHorizontalScroll(page);
    await save(panel);
    expect((await storedImages(fixture)).series).toEqual({ visualId: photo.id });

    await page.goto(`/series/${fixture.suffix}`);
    await expect(headerImage(page, photo)).toHaveCount(1);

    const again = await openPanel(page, "/admin/series", `Série ${fixture.suffix}`);
    await (await whenInteractive(again.getByRole("group", { name: "Visuel de la série (motif)" }).getByRole("button", { name: `Retirer ${photo.originalName}` }))).click();
    await save(again);
    expect((await storedImages(fixture)).series).toEqual({ visualId: null });

    await page.goto(`/series/${fixture.suffix}`);
    await expect(page.getByRole("heading", { level: 1, name: `Série ${fixture.suffix}` })).toBeVisible();
    await expect(headerImage(page, photo)).toHaveCount(0);
  });

  test("[BO-07 §5] a media without alternative text cannot be chosen, and the server refuses it", async ({ page }) => {
    const panel = await openPanel(page, "/admin/series", `Série ${fixture.suffix}`);
    const field = panel.getByRole("group", { name: "Visuel de la série (motif)" });
    await (await whenInteractive(field.getByRole("button", { name: "Choisir dans la médiathèque" }))).click();
    const picker = page.getByRole("dialog", { name: "Médiathèque" });
    await picker.getByRole("searchbox", { name: "Rechercher" }).fill(fixture.bareName);
    await expect(picker.getByRole("button", { name: `Sélectionner ${fixture.bareName}` })).toBeDisabled();
    await picker.getByRole("button", { name: "Fermer" }).click();

    // A forged form (the picker never offers it) still reaches the server check.
    await choose(page, field, photo);
    await field.locator('input[name="visualId"]').evaluate((input, id) => ((input as HTMLInputElement).value = id), fixture.bareMediaId);
    await panel.getByRole("button", { name: "Enregistrer" }).click();

    await expect(panel.getByText("Une image choisie n'existe plus ou n'a pas de texte alternatif : renseignez-le dans la médiathèque.")).toBeVisible();
    expect((await storedImages(fixture)).series).toEqual({ visualId: null });
  });
});
