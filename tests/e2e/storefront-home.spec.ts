import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, whenInteractive } from "./support/admin";

test.describe("home page", () => {
  test("[FO-02.1] shows the sections in order with a continuous Roman numbering, without horizontal scroll", async ({ page }) => {
    await page.goto("/");
    await expectNoHorizontalScroll(page);

    await expect(page.getByRole("heading", { name: "Le Temps De Dieu n'est pas celui des Hommes.", level: 1 })).toBeVisible();
    const sections = await page.locator("[data-section]").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-section")));
    expect(sections.slice(0, 4)).toEqual(["hero", "trust", "audiences", "categories"]);
    // Sections without content are left out: the numerals follow the sections shown.
    const captions = await page.locator("section p.uppercase").allTextContents();
    const numerals = captions.map((caption) => /^([IVX]+) ·/.exec(caption.trim())?.[1]).filter(Boolean);
    expect(numerals.slice(0, 3)).toEqual(["II", "III", "IV"]);
  });

  test("[FO-02.3] the tiles, the series and the cards lead to the right destination", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("link", { name: "Hommes" }).first()).toHaveAttribute("href", "/store/public/hommes");
    await expect(page.getByRole("link", { name: /Les Horloges/ }).first()).toHaveAttribute("href", "/series/les-horloges");
    await expect(page.getByRole("link", { name: "Voir tout" })).toHaveAttribute("href", /\/store\?selection=/);

    await (await whenInteractive(page.getByRole("tab", { name: "Best-sellers" }))).click();
    await expect(page.getByRole("tab", { name: "Best-sellers" })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tabpanel").getByRole("button", { name: "Détails" }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("[FO-02] the selection tabs are driven with the arrow keys", async ({ page }) => {
    await page.goto("/");
    const first = await whenInteractive(page.getByRole("tab").first());

    await first.focus();
    await page.keyboard.press("ArrowRight");

    await expect(page.getByRole("tab").nth(1)).toBeFocused();
    await expect(page.getByRole("tab").nth(1)).toHaveAttribute("aria-selected", "true");
  });

  test("[FO-02.2] the hero starts on the first slide, pauses on request and can be paused with a button", async ({ page }) => {
    await page.goto("/");
    const hero = page.getByRole("region", { name: "Diaporama" });

    await expect(hero.locator("[data-active='true']")).toHaveCount(1);
    await expect(hero.locator(".hero-slide").first()).toHaveAttribute("data-active", "true");
    const pause = await whenInteractive(hero.getByRole("button", { name: "Mettre le diaporama en pause" }));
    await pause.click();
    await expect(hero.getByRole("button", { name: "Relancer le diaporama" })).toHaveAttribute("aria-pressed", "true");
    await hero.getByRole("button", { name: "Afficher l'image 2" }).click();
    await expect(hero.locator(".hero-slide").nth(1)).toHaveAttribute("data-active", "true");
  });

  test("[FO-02.6] the logo introduction can be skipped with a click", async ({ page }) => {
    await page.goto("/");
    const intro = page.getByTestId("intro-overlay");

    await expect(intro).toBeAttached();
    await whenInteractive(intro);
    await intro.dispatchEvent("click");
    await expect(intro).toHaveClass(/is-skipped/);
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("[FO-02.6] the introduction does not play and the slider does not move by itself", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByTestId("intro-overlay")).toBeHidden();
    await page.waitForTimeout(500);
    await expect(page.locator(".hero-slide.is-entering")).toHaveCount(0);
    await expect(page.locator(".hero-slide").first()).toHaveAttribute("data-active", "true");
    await expectNoHorizontalScroll(page);
  });

  test("the animations of the wrapper are stopped by the stylesheet", async ({ page }) => {
    await page.goto("/");

    const duration = await page.locator(".wave-char").first().evaluate((element) => getComputedStyle(element).animationDuration);
    expect(parseFloat(duration)).toBeLessThan(0.01);
  });
});

test.describe("animations enabled", () => {
  test("[A4] the wave runs on the motto and the wrapper lists the active effects", async ({ page }) => {
    await page.goto("/");

    await expect(page.locator("[data-anim]").first()).toHaveAttribute("data-anim", /wave/);
    const name = await page.locator(".wave-char").first().evaluate((element) => getComputedStyle(element).animationName);
    expect(name).toContain("ltdd-wave");
  });
});
