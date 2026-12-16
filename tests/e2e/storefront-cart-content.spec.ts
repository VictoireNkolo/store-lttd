import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll } from "./support/admin";
import { claimVariant, fillCart, firstZone } from "./support/commerce";

const projectSlot = (name: string) => ({ "mobile-390": 0, "desktop-1440": 1 })[name] ?? 2;

test.describe("cart reassurance, best-sellers and delivery page", () => {
  test("[FO-06.5] the empty cart offers the best-sellers and a link to the Store", async ({ page }) => {
    await page.goto("/panier");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const section = page.getByTestId("cart-best-sellers");
    await expect(section).toBeVisible();
    await expect(section.getByRole("heading", { name: "Nos best-sellers" })).toBeVisible();
    await expect(section.locator("li").first()).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("[FO-06.1] the reassurance of the delivery page sits under the total, in the cart page and in the drawer", async ({ page }, testInfo) => {
    const variant = await claimVariant({ discounted: false, slot: 20 + projectSlot(testInfo.project.name), stock: 5 });
    await fillCart(page, [{ variant, quantity: 1 }]);
    const reassurance = page.getByTestId("cart-reassurance");
    await expect(reassurance).toContainText("Zones et tarifs de livraison");
    await expect(reassurance.getByRole("link", { name: "Livraison et retours" })).toHaveAttribute("href", "/livraison-retours");

    await page.goto("/store");
    await page.getByRole("button", { name: /panier/i }).first().click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByTestId("cart-reassurance")).toContainText("retrait gratuit en boutique");
    await expectNoHorizontalScroll(page);
  });

  test("[FO-07.7] the delivery page lists the zones and fees kept in the administration", async ({ page }) => {
    const zone = await firstZone();
    await page.goto("/livraison-retours");
    const table = page.getByTestId("delivery-zones");
    await expect(table.getByRole("row").filter({ hasText: zone.name })).toBeVisible();
    await expect(table.getByRole("heading", { name: "Retrait en boutique" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
});
