import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll } from "./support/admin";

test.describe("campaign page", () => {
  test("[FO-05.1] /soldes shows the running campaign, its countdown and only discounted products with barred prices", async ({ page }) => {
    const response = await page.goto("/soldes");
    expect(response?.status()).toBe(200);

    await expect(page.getByRole("heading", { name: "Soldes de fin d'année", level: 1 })).toBeVisible();
    await expect(page.getByTestId("countdown")).toBeVisible();
    const products = page.getByRole("list", { name: "Soldes de fin d'année" }).getByRole("listitem");
    await expect(products.first()).toBeVisible();
    const count = await products.count();
    for (let index = 0; index < count; index += 1) {
      await expect(products.nth(index).locator("s")).toBeVisible();
      await expect(products.nth(index).getByText("-30 %")).toBeVisible();
    }
    await expectNoHorizontalScroll(page);
  });

  test("an unknown campaign is a 404 with a way back to the Store", async ({ page }) => {
    const response = await page.goto("/soldes/campagne-inconnue");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("link", { name: "Voir le Store" })).toBeVisible();
  });
});
