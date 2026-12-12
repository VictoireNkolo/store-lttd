import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, whenInteractive } from "./support/admin";

test.describe("storefront shell", () => {
  test("[FO-01.1] every page shows the announcement bar, the header, the footer and the floating elements without horizontal scroll", async ({ page }) => {
    for (const path of ["/", "/store", "/series", "/series/bandeau"]) {
      await page.goto(path);
      await expect(page.getByRole("region", { name: "Annonces" })).toBeVisible();
      await expect(page.getByRole("banner")).toBeVisible();
      await expect(page.getByRole("contentinfo")).toBeVisible();
      await expect(page.getByRole("button", { name: /thème/ })).toBeVisible();
      await expectNoHorizontalScroll(page);
    }
  });

  test("[FO-01.4] the padlock of the footer leads to /admin and has no visible label", async ({ page }) => {
    await page.goto("/");
    const padlock = page.getByRole("link", { name: "Espace équipe (connexion à l'administration)" });

    await expect(padlock).toHaveAttribute("href", "/admin");
    await expect(padlock).toHaveAttribute("rel", /nofollow/);
    await expect(padlock).toHaveText("");
  });

  test("[FO-01.5] the Crina Studio credit opens in a new tab", async ({ page }) => {
    await page.goto("/");
    const credit = page.getByRole("link", { name: /Made by Crina Studio/ });

    await expect(credit).toHaveAttribute("href", "https://crinastudio.com/");
    await expect(credit).toHaveAttribute("target", "_blank");
    await expect(credit).toHaveAttribute("rel", /noopener/);
  });

  test("[FO-01.6] the Store mega menu opens with the keyboard and Escape closes it", async ({ page, isMobile }) => {
    test.skip(isMobile, "The mega menus are the desktop navigation.");
    await page.goto("/");
    const store = await whenInteractive(page.getByRole("button", { name: "Store", exact: true }));

    await store.focus();
    await page.keyboard.press("Enter");
    await expect(store).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("link", { name: "T-shirts", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Tout le Store →" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(store).toHaveAttribute("aria-expanded", "false");
    await expect(store).toBeFocused();
  });

  test("[FO-01.6] the mobile drawer opens and Escape closes it", async ({ page, isMobile }) => {
    test.skip(!isMobile, "The drawer is the mobile navigation.");
    await page.goto("/");

    await (await whenInteractive(page.getByRole("button", { name: "Ouvrir le menu" }))).click();
    const drawer = page.getByRole("dialog", { name: "Menu" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("link", { name: "Contact" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  test("[FO-01.6] the search panel suggests products after two characters and Enter shows the results", async ({ page }) => {
    await page.goto("/");

    await (await whenInteractive(page.getByRole("button", { name: "Rechercher", exact: true }))).click();
    const input = page.getByRole("combobox", { name: "Rechercher un article" });
    await expect(input).toBeFocused();
    await input.fill("t-shirt");
    await expect(page.getByRole("listbox", { name: "Suggestions" }).getByRole("option")).not.toHaveCount(0);
    expect(await page.getByRole("option").count()).toBeLessThanOrEqual(5);

    await input.press("Enter");
    await expect(page).toHaveURL(/\/store\?q=t-shirt/);
  });

  test("[FO-01.7] the chosen theme is kept after a reload, without flash", async ({ page }) => {
    await page.goto("/");

    await (await whenInteractive(page.getByRole("button", { name: "Passer au thème clair" }))).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await (await whenInteractive(page.getByRole("button", { name: "Passer au thème sombre" }))).click();
  });

  test("the 404 page keeps the shell and leads back to the shop", async ({ page }) => {
    const response = await page.goto("/cette-page-n-existe-pas");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page introuvable", level: 1 })).toBeVisible();
    await expect(page.getByRole("banner")).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expect(page.getByRole("link", { name: "Voir le Store" })).toHaveAttribute("href", "/store");
  });
});
