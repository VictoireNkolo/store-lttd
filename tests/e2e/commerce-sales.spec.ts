import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, whenInteractive } from "./support/admin";

async function resultCount(page: Page): Promise<number> {
  const text = (await page.getByRole("status").filter({ hasText: /article/ }).first().textContent()) ?? "";
  return Number(/(\d+) article/.exec(text)?.[1]);
}

test.describe("campaign page", () => {
  test("[FO-05.1] /soldes shows the running campaign, its countdown and only discounted products with barred prices", async ({ page }) => {
    const response = await page.goto("/soldes");
    expect(response?.status()).toBe(200);

    await expect(page.getByRole("heading", { name: "Soldes de fin d'année", level: 1 })).toBeVisible();
    await expect(page.getByTestId("countdown")).toBeVisible();
    const products = page.getByTestId("product-grid").getByRole("article");
    await expect(products.first()).toBeVisible();
    const count = await products.count();
    for (let index = 0; index < count; index += 1) {
      await expect(products.nth(index).locator("s")).toBeVisible();
      await expect(products.nth(index).getByText("-30 %")).toBeVisible();
    }
    await expectNoHorizontalScroll(page);
  });

  test("[FO-05 §page dédiée] /soldes carries the Store filters: counts, URL parameters, chips, restricted to the discounted products", async ({ page, isMobile }) => {
    await page.goto("/soldes");
    const all = await resultCount(page);
    expect(all).toBeGreaterThan(0);

    if (isMobile) await (await whenInteractive(page.getByRole("button", { name: /^Filtrer/ }))).click();
    const panel = isMobile ? page.getByRole("dialog", { name: "Filtres" }) : page.locator("div[aria-label='Filtres']");
    await expect(panel.getByText("Public", { exact: true })).toBeVisible();
    // Every product of the page is discounted: the « En promotion » option counts them all.
    await expect(panel.getByRole("checkbox", { name: new RegExp(`^En promotion \\(${all}\\)`) })).toBeVisible();
    await (await whenInteractive(panel.getByRole("checkbox", { name: /^Hommes/ }))).click();
    await expect(page).toHaveURL(/\/soldes\?.*public=hommes/);
    expect(await resultCount(page)).toBeLessThanOrEqual(all);

    await page.goto("/soldes?public=hommes&tri=prix-asc");
    await expect(page.getByRole("heading", { name: "Soldes de fin d'année", level: 1 })).toBeVisible();
    await (await whenInteractive(page.getByRole("button", { name: "Retirer le filtre Hommes" }))).click();
    await expect(page).toHaveURL(/\/soldes\?tri=prix-asc$/);
    await expect.poll(() => resultCount(page)).toBe(all);
    const products = page.getByTestId("product-grid").getByRole("article");
    for (let index = 0; index < (await products.count()); index += 1) await expect(products.nth(index).locator("s")).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("[FO-05 §page dédiée] the campaign page loads more with « Voir plus », the URL keeps the page", async ({ page }) => {
    await page.goto("/soldes");
    const total = await resultCount(page);
    const grid = page.getByTestId("product-grid");
    await expect(grid.getByRole("article")).toHaveCount(Math.min(total, 12));
    if (total <= 12) {
      await expect(page.getByRole("link", { name: "Voir plus" })).toHaveCount(0);
      return;
    }
    await (await whenInteractive(page.getByRole("link", { name: "Voir plus" }))).click();
    await expect(page).toHaveURL(/\/soldes\?page=2/);
    expect(await grid.getByRole("article").count()).toBeGreaterThan(12);
  });

  test("an unknown campaign is a 404 with a way back to the Store", async ({ page }) => {
    const response = await page.goto("/soldes/campagne-inconnue");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("link", { name: "Voir le Store" })).toBeVisible();
  });
});
