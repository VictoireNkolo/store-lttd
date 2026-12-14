import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";

// The list is global: the spec runs alone, adds its own terms and removes them again.
const FIRST = "Parka E2E";
const SECOND = "Écharpe E2E";

function panel(page: Page, term: string) {
  return page.locator("details").filter({ has: page.locator("summary", { hasText: term }) }).first();
}

async function addTerm(page: Page, term: string): Promise<void> {
  await page.goto("/admin/menus?onglet=recherche");
  await page.getByText("Ajouter un terme").click();
  await (await whenInteractive(page.getByRole("textbox", { name: /^Terme de recherche/ }).first())).fill(term);
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByText("Terme ajouté.")).toBeVisible();
}

async function removeTerm(page: Page, term: string): Promise<void> {
  await page.goto("/admin/menus?onglet=recherche");
  const item = panel(page, term);
  await item.locator("summary").click();
  await item.getByRole("button", { name: "Supprimer" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();
  await expect(item).toHaveCount(0);
}

async function openSearch(page: Page) {
  await page.goto("/");
  await (await whenInteractive(page.getByRole("button", { name: "Rechercher", exact: true }))).click();
  return page.getByRole("search");
}

test.describe("popular searches", () => {
  test("[BO-07.8][FO-01.8] a term added in the admin shows in the storefront search, in order, and a click runs the search", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await addTerm(page, FIRST);
    await addTerm(page, SECOND);

    await page.goto("/admin/menus?onglet=recherche");
    await expectNoHorizontalScroll(page);
    await panel(page, SECOND).locator("summary").click();
    await page.getByRole("button", { name: `Monter ${SECOND}` }).click();
    await expect(page.getByText("Ordre modifié.")).toBeVisible();

    const search = await openSearch(page);
    const chips = search.getByRole("list", { name: "Populaires" }).getByRole("link");
    await expect(search.getByText("Populaires", { exact: true }).first()).toBeVisible();
    const labels = await chips.allTextContents();
    expect(labels.indexOf(SECOND)).toBeGreaterThanOrEqual(0);
    expect(labels.indexOf(SECOND)).toBe(labels.indexOf(FIRST) - 1);
    await expectNoHorizontalScroll(page);

    await search.getByRole("link", { name: FIRST }).click();
    await expect(page).toHaveURL(new RegExp(`/store\\?q=${encodeURIComponent(FIRST).replace(/%20/g, "(%20|\\+)")}`));

    await removeTerm(page, FIRST);
    await removeTerm(page, SECOND);
    const reopened = await openSearch(page);
    await expect(reopened.getByRole("link", { name: FIRST })).toHaveCount(0);
  });

  test("[BO-07.8] a duplicate, ignoring case and accents, is refused", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await addTerm(page, FIRST);

    await page.getByRole("textbox", { name: /^Terme de recherche/ }).first().fill("parka e2e");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await expect(page.getByText("Ce terme existe déjà dans la liste.")).toBeVisible();

    await removeTerm(page, FIRST);
  });

  test("[BO-07.8] the orders manager has no access to the popular searches", async ({ page }, testInfo) => {
    await logInAs(page, "orders", testInfo);

    const response = await page.goto("/admin/menus?onglet=recherche");

    expect(response?.status()).toBe(403);
    await expect(page.getByRole("heading", { name: "Accès refusé" })).toBeVisible();
  });
});
