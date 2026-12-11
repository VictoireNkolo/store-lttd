import { expect, test } from "@playwright/test";

test.describe("storefront shell", () => {
  test("renders in French, in the dark theme by default, without horizontal scroll", async ({ page }) => {
    await page.goto("/");

    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.locator("html")).not.toHaveAttribute("data-theme", "light");
    await expect(page.locator("main#contenu")).toBeVisible();

    const hasHorizontalScroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(hasHorizontalScroll).toBe(false);
  });

  test("restores the light theme from the cookie on the server, without flash", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "ltdd-theme", value: "light", url: baseURL ?? "http://localhost:3100" }]);

    await page.goto("/");

    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("offers a skip link to the main content as the first focusable element", async ({ page, isMobile }) => {
    test.skip(isMobile, "Keyboard navigation is checked on desktop.");
    await page.goto("/");

    await page.keyboard.press("Tab");

    await expect(page.getByRole("link", { name: "Aller au contenu" })).toBeFocused();
  });
});
