import { expect, test, type Page } from "@playwright/test";
import { expectFitsViewport, logInAs, whenInteractive } from "./support/admin";
import { uniqueSlug, withTestDatabase } from "./support/content-db";

type Fixture = { suffix: string; names: string[]; ids: string[]; brandId: string; chartId: string };

// Products of the test, each project with its own: the seeded ones stay untouched.
async function givenProducts(projectName: string, count: number): Promise<Fixture> {
  const suffix = uniqueSlug("shell", projectName);
  return withTestDatabase(async (prisma) => {
    const brand = await prisma.brand.findFirstOrThrow({ where: { deletedAt: null }, orderBy: { position: "asc" } });
    const chart = await prisma.sizeChart.findFirstOrThrow({ orderBy: { position: "asc" } });
    const names: string[] = [];
    const ids: string[] = [];
    for (let index = 1; index <= count; index += 1) {
      const name = `Produit ${suffix} ${index}`;
      const product = await prisma.product.create({
        data: { ref: `E2E-${suffix}-${index}`.toUpperCase(), slug: `${suffix}-${index}`, name, brandId: brand.id, sizeChartId: chart.id, basePrice: 1000 * index, status: "draft" },
      });
      names.push(name);
      ids.push(product.id);
    }
    return { suffix, names, ids, brandId: brand.id, chartId: chart.id };
  });
}

async function removeProducts(fixture: Fixture): Promise<void> {
  await withTestDatabase(async (prisma) => {
    const copies = await prisma.product.findMany({ where: { ref: { startsWith: `E2E-${fixture.suffix}`.toUpperCase() } }, select: { id: true } });
    await prisma.productCategory.deleteMany({ where: { productId: { in: copies.map((copy) => copy.id) } } });
    await prisma.variant.deleteMany({ where: { productId: { in: copies.map((copy) => copy.id) } } });
    await prisma.productColor.deleteMany({ where: { productId: { in: copies.map((copy) => copy.id) } } });
    await prisma.product.deleteMany({ where: { id: { in: copies.map((copy) => copy.id) } } });
  });
}

const toast = (page: Page, text: string | RegExp) => page.getByRole("status").filter({ hasText: text });

test.describe("[BO-03] administration shell", () => {
  let fixture: Fixture;

  test.beforeEach(async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    fixture = await givenProducts(testInfo.project.name, 3);
    await logInAs(page, "admin", testInfo);
  });

  test.afterEach(async () => {
    if (fixture) await removeProducts(fixture);
  });

  test("[BO-03.2] the search follows the typing after 250 ms, shows a chip, and the sort lives in the address", async ({ page }) => {
    await page.goto("/admin/produits");
    await (await whenInteractive(page.getByRole("searchbox", { name: "Rechercher" }))).fill(fixture.suffix);

    await expect(page).toHaveURL(new RegExp(`q=${fixture.suffix}`));
    await expect(page.getByText("3 résultat(s)")).toBeVisible();
    await expect(page.getByTestId("filter-chips").getByRole("link", { name: /Retirer le filtre : Recherche/ })).toBeVisible();

    await page.getByRole("link", { name: /^Trier par Produit/ }).click();
    await expect(page).toHaveURL(/tri=name&sens=asc/);
    await page.getByRole("link", { name: /^Trier par Produit/ }).click();
    await expect(page).toHaveURL(/tri=name&sens=desc/);
    const rows = page.getByRole("row").filter({ hasText: fixture.suffix });
    await expect(rows.first()).toContainText(`${fixture.suffix} 3`);

    await page.getByRole("link", { name: /Retirer le filtre : Recherche/ }).click();
    await expect(page).not.toHaveURL(/q=/);
    await expectFitsViewport(page);
  });

  test("[BO-03.2] products are hidden together, then deleted together, with a confirmation each time", async ({ page }) => {
    await page.goto(`/admin/produits?q=${fixture.suffix}`);
    await (await whenInteractive(page.getByRole("checkbox", { name: `Sélectionner ${fixture.names[0]}` }))).check();
    await page.getByRole("checkbox", { name: `Sélectionner ${fixture.names[1]}` }).check();
    await expect(page.getByTestId("bulk-bar")).toContainText("2 sélectionné(s)");

    const barBox = await page.getByTestId("bulk-bar").boundingBox();
    await page.getByTestId("bulk-bar").getByRole("button", { name: "Masquer" }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toContainText("Masquer 2 produit(s) ?");
    await confirm.getByRole("button", { name: "Masquer" }).click();
    await expect(toast(page, "2 produit(s) retiré(s) de la vitrine (masqués).")).toBeVisible();
    // Under the top bar: a toast never covers the bulk actions bar nor the footer of a drawer.
    const toastBox = await toast(page, "2 produit(s)").boundingBox();
    expect(toastBox && toastBox.y + toastBox.height < (barBox?.y ?? 0)).toBe(true);
    const statuses = await withTestDatabase((prisma) => prisma.product.findMany({ where: { id: { in: fixture.ids } }, select: { name: true, status: true }, orderBy: { name: "asc" } }));
    expect(statuses.map((product) => product.status)).toEqual(["hidden", "hidden", "draft"]);

    await page.getByRole("checkbox", { name: "Sélectionner tous les éléments de la page" }).check();
    await page.getByTestId("bulk-bar").getByRole("button", { name: "Supprimer" }).click();
    await expect(page.getByRole("alertdialog")).toContainText("Supprimer 3 produit(s) ?");
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(toast(page, "3 produit(s) placé(s) dans la corbeille.")).toBeVisible();
    await expect(page.getByText("0 résultat(s)")).toBeVisible();
    const trashed = await withTestDatabase((prisma) => prisma.product.count({ where: { id: { in: fixture.ids }, deletedAt: { not: null } } }));
    expect(trashed).toBe(3);
    const journal = await withTestDatabase((prisma) => prisma.auditLogEntry.count({ where: { action: "product.deleted", entityId: { in: fixture.ids } } }));
    expect(journal).toBe(3);
  });

  test("[BO-03.4] a deleted product is restored from the trash", async ({ page }) => {
    await withTestDatabase((prisma) => prisma.product.update({ where: { id: fixture.ids[0] as string }, data: { deletedAt: new Date() } }));

    await page.goto("/admin/corbeille");
    const item = page.getByTestId("trash-list").getByRole("listitem").filter({ hasText: fixture.names[0] as string });
    await expect(item).toContainText("Produit");
    await (await whenInteractive(item.getByRole("button", { name: /^Restaurer/ }))).click();
    await expect(toast(page, `« ${fixture.names[0]} » est restauré.`)).toBeVisible();

    const restored = await withTestDatabase((prisma) => prisma.product.findUniqueOrThrow({ where: { id: fixture.ids[0] as string }, select: { deletedAt: true } }));
    expect(restored.deletedAt).toBeNull();
    await expectFitsViewport(page);
  });

  test("[BO-03.4] a published product that is no longer complete comes back hidden, and the toast says so", async ({ page }) => {
    await withTestDatabase((prisma) => prisma.product.update({ where: { id: fixture.ids[0] as string }, data: { status: "published", deletedAt: new Date() } }));

    await page.goto("/admin/corbeille");
    const item = page.getByTestId("trash-list").getByRole("listitem").filter({ hasText: fixture.names[0] as string });
    await (await whenInteractive(item.getByRole("button", { name: /^Restaurer/ }))).click();

    await expect(toast(page, /restauré, mais masqué/)).toBeVisible();
    const restored = await withTestDatabase((prisma) => prisma.product.findUniqueOrThrow({ where: { id: fixture.ids[0] as string }, select: { status: true, deletedAt: true } }));
    expect([restored.status, restored.deletedAt]).toEqual(["hidden", null]);
  });

  test("[BO-03.4] a product whose series is still in the trash cannot be restored, and the reason is explained", async ({ page }) => {
    const seriesName = `Série ${fixture.suffix}`;
    await withTestDatabase(async (prisma) => {
      const series = await prisma.series.create({ data: { name: seriesName, slug: fixture.suffix, brandId: fixture.brandId, deletedAt: new Date() } });
      await prisma.product.update({ where: { id: fixture.ids[0] as string }, data: { seriesId: series.id, deletedAt: new Date() } });
    });

    await page.goto("/admin/corbeille");
    const item = page.getByTestId("trash-list").getByRole("listitem").filter({ hasText: fixture.names[0] as string });
    await (await whenInteractive(item.getByRole("button", { name: /^Restaurer/ }))).click();

    await expect(item.getByRole("alert")).toContainText(`Restauration impossible : la série « ${seriesName} » est dans la corbeille : restaurez-la d'abord`);
    const stillTrashed = await withTestDatabase((prisma) => prisma.product.findUniqueOrThrow({ where: { id: fixture.ids[0] as string }, select: { deletedAt: true } }));
    expect(stillTrashed.deletedAt).not.toBeNull();

    await withTestDatabase(async (prisma) => {
      await prisma.product.update({ where: { id: fixture.ids[0] as string }, data: { seriesId: null } });
      await prisma.series.deleteMany({ where: { slug: fixture.suffix } });
    });
  });

  test("[BO-03.6] a product is duplicated as a draft named '(copie)'", async ({ page }) => {
    await page.goto(`/admin/produits?q=${fixture.suffix}`);
    await (await whenInteractive(page.getByRole("row").filter({ hasText: fixture.names[0] as string }).getByRole("button", { name: "Dupliquer" }))).click();

    await expect(page).toHaveURL(/\/admin\/produits\/[a-z0-9]+$/);
    await expect(page.getByRole("heading", { level: 1, name: `${fixture.names[0]} (copie)` })).toBeVisible();
    const copy = await withTestDatabase((prisma) => prisma.product.findFirstOrThrow({ where: { name: `${fixture.names[0]} (copie)` }, select: { status: true, ref: true } }));
    expect(copy.status).toBe("draft");
    expect(copy.ref).toBe(`E2E-${fixture.suffix}-1-COPIE`.toUpperCase());
  });

  test("[BO-03.5] the preview shows an unpublished product without publishing it, through a signed link", async ({ page, context }) => {
    await page.goto(`/admin/produits/${fixture.ids[0]}`);
    const [preview] = await Promise.all([context.waitForEvent("page"), page.getByRole("link", { name: /^Aperçu/ }).click()]);
    await preview.waitForLoadState();

    await expect(preview).toHaveURL(/\/apercu\/produit\/.+/);
    // The modal of the storefront itself, with a notice instead of any way to buy, share or close it.
    const modal = preview.getByRole("dialog", { name: fixture.names[0] as string });
    await expect(modal).toBeVisible();
    await expect(modal.getByRole("status").first()).toContainText("Aperçu non publié");
    await expect(modal.getByTestId("availability")).toBeVisible();
    await expect(modal.getByText(/FCFA/).first()).toBeVisible();
    await expect(modal.getByRole("button", { name: /^Commander/ })).toBeDisabled();
    await expect(modal.getByRole("button", { name: "Ajouter au panier" })).toBeDisabled();
    await expect(modal.getByRole("button", { name: "Fermer la fiche produit" })).toHaveCount(0);
    expect(await preview.evaluate(() => window.localStorage.getItem("ltdd-panier") ?? "[]")).toBe("[]");
    await expectFitsViewport(preview);

    const publicPage = await page.request.get(`/store/produit/${fixture.suffix}-1`);
    expect(publicPage.status()).toBe(404);

    const response = await page.request.get("/apercu/produit/forged.token");
    expect(response.headers()["x-robots-tag"]).toContain("noindex");
    expect((await page.request.get("/apercu/produit/%E0%A4%A")).status()).toBeLessThan(500);
    await expect(preview.getByText(/Brouillon|Stock :/)).toHaveCount(0);
    await preview.goto("/apercu/produit/forged.token");
    await expect(preview.getByTestId("preview-expired")).toContainText("Ce lien d'aperçu a expiré");
  });

  test("[BO-03.3] leaving a modified form through the menu asks for a confirmation", async ({ page }) => {
    await page.goto(`/admin/produits/${fixture.ids[0]}`);
    const name = await whenInteractive(page.getByRole("textbox", { name: "Nom", exact: true }));
    await name.fill(`${fixture.names[0]} modifié`);

    const openMenu = page.getByRole("button", { name: "Ouvrir le menu" });
    const messagesLink = page.getByRole("link", { name: "Messages de contact" });
    if (await openMenu.isVisible()) await openMenu.click();
    await messagesLink.click();

    const alert = page.getByRole("alertdialog", { name: "Quitter sans enregistrer ?" });
    await expect(alert).toBeVisible();
    await alert.getByRole("button", { name: "Rester sur la page" }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/produits/${fixture.ids[0]}`));

    // On mobile the menu drawer is still open: nothing to reopen.
    await messagesLink.click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Quitter sans enregistrer" }).click();
    await expect(page).toHaveURL(/\/admin\/messages/);
  });
  test("[BO-03.3] typing in the rich description also asks for a confirmation before leaving", async ({ page }) => {
    await page.goto(`/admin/produits/${fixture.ids[0]}`);
    await whenInteractive(page.getByRole("textbox", { name: "Nom", exact: true }));
    const editor = page.getByRole("textbox", { name: "Description longue", exact: true });
    await editor.click();
    await page.keyboard.type("Texte riche modifié");

    const openMenu = page.getByRole("button", { name: "Ouvrir le menu" });
    if (await openMenu.isVisible()) await openMenu.click();
    await page.getByRole("link", { name: "Messages de contact" }).click();

    await expect(page.getByRole("alertdialog", { name: "Quitter sans enregistrer ?" })).toBeVisible();
  });

  test("[BO-03.2] the colors are reordered with the buttons or the keyboard handle, and the order is saved at once", async ({ page }) => {
    const first = `Zz1 ${fixture.suffix}`;
    const second = `Zz2 ${fixture.suffix}`;
    const positions = () =>
      withTestDatabase(async (prisma) => {
        const rows = await prisma.color.findMany({ where: { name: { in: [first, second] } }, select: { name: true, position: true } });
        return Object.fromEntries(rows.map((row) => [row.name, row.position]));
      });
    await withTestDatabase(async (prisma) => {
      await prisma.color.create({ data: { code: `z1-${fixture.suffix}`, name: first, hex: "#112233", position: 9000 } });
      await prisma.color.create({ data: { code: `z2-${fixture.suffix}`, name: second, hex: "#445566", position: 9001 } });
    });

    try {
      await page.goto("/admin/referentiels");
      await (await whenInteractive(page.getByRole("button", { name: `Monter ${second}` }))).click();
      await expect(toast(page, "Ordre enregistré : il s'applique sur la vitrine.")).toBeVisible();
      await expect.poll(async () => {
        const stored = await positions();
        return (stored[second] ?? 0) < (stored[first] ?? 0);
      }).toBe(true);

      await page.reload();
      const handle = await whenInteractive(page.getByRole("button", { name: new RegExp(`^Déplacer ${second}`) }));
      await handle.focus();
      // The keyboard sensor measures the list between two keys: give it a frame each time.
      await page.keyboard.press("Space");
      await page.waitForTimeout(250);
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(250);
      await page.keyboard.press("Space");
      await expect.poll(async () => {
        const stored = await positions();
        return (stored[first] ?? 0) < (stored[second] ?? 0);
      }).toBe(true);
      await expectFitsViewport(page);
    } finally {
      await withTestDatabase((prisma) => prisma.color.deleteMany({ where: { name: { in: [first, second] } } }));
    }
  });
});
