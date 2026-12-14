import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, whenInteractive } from "./support/admin";
import {
  createHomeFixtures,
  deleteHomeFixtures,
  endSalesYesterday,
  refreshCampaignPages,
  runSalesNow,
  saveSalesState,
  setSalesState,
  type HomeFixtures,
} from "./support/home-fixtures";
import { uniqueSlug } from "./support/content-db";

// These specs change the campaign of the database and publish ambassadors, awards and partners: the `serial-*`
// projects run them alone, and the original state is restored at the end.
test.describe.configure({ mode: "serial" });

// The hero is numbered I but shows no numeral: the visible numerals start at II.
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const ANNOUNCEMENT = "Soldes E2E : jusqu'à -30 %";

let original: Awaited<ReturnType<typeof saveSalesState>>;
let fixtures: HomeFixtures;

test.beforeAll(async ({}, testInfo) => {
  original = await saveSalesState();
  fixtures = await createHomeFixtures(uniqueSlug("x", testInfo.project.name).slice(-12));
});

test.afterAll(async () => {
  await setSalesState(original);
  await deleteHomeFixtures();
});

async function numerals(page: Page): Promise<string[]> {
  return page.locator("[data-section]").evaluateAll((sections) =>
    sections.flatMap((section) => {
      const caption = section.querySelector("p")?.textContent ?? "";
      const match = /^([IVX]+) · /.exec(caption.trim());
      return match?.[1] ? [match[1]] : [];
    }),
  );
}

test.describe("sales on the storefront", () => {
  test("[FO-02.4] [FO-05.1] during the campaign, the home shows the banner with a server-time countdown, the menu entry and the announcement", async ({ page, request }) => {
    await runSalesNow(ANNOUNCEMENT);
    await refreshCampaignPages(request);

    await page.goto("/");
    const sales = page.locator('[data-section="sales"]');
    await expect(sales.getByRole("heading", { name: "Soldes de fin d'année" })).toBeVisible();
    await expect(sales.getByText("-30 %")).toBeVisible();
    await expect(sales.getByText("Introduction des soldes E2E")).toBeVisible();
    await expect(sales.getByTestId("countdown")).toBeVisible();
    await expect(sales.getByRole("link", { name: "Voir les soldes" })).toHaveAttribute("href", "/soldes");
    await expect(page.getByText(ANNOUNCEMENT)).toBeVisible();
    await expect(page.locator('header a[href="/soldes"]').first()).toBeAttached();
    await expectNoHorizontalScroll(page);
  });

  test("[FO-02.4] the countdown counts down from the server time, not from the phone clock", async ({ page, request }) => {
    await runSalesNow(ANNOUNCEMENT);
    await refreshCampaignPages(request);
    // A phone one year late: the remaining days must still be the ones of the server.
    await page.addInitScript(() => {
      const phoneNow = Date.now.bind(Date);
      Date.now = () => phoneNow() - 365 * 86_400_000;
    });

    await page.goto("/");

    const days = await page.locator('[data-section="sales"]').getByTestId("countdown").locator("li").first().locator("span").first().textContent();
    expect(Number(days)).toBeLessThanOrEqual(3);
  });

  test("[FO-02.1] [FO-05.1] out of the period, the banner, the menu entry, the announcement, the badges and the page are gone and the numbering stays continuous", async ({ page, request }) => {
    await runSalesNow(ANNOUNCEMENT);
    await refreshCampaignPages(request);
    await page.goto("/");
    const withSales = await numerals(page);
    expect(withSales).toEqual(ROMAN.slice(1, withSales.length + 1));

    await endSalesYesterday();
    await refreshCampaignPages(request);
    await page.goto("/");

    await expect(page.locator('[data-section="sales"]')).toHaveCount(0);
    await expect(page.getByText(ANNOUNCEMENT)).toHaveCount(0);
    await expect(page.locator('header a[href="/soldes"]')).toHaveCount(0);
    const withoutSales = await numerals(page);
    expect(withoutSales).toEqual(ROMAN.slice(1, withoutSales.length + 1));
    expect(withoutSales).toHaveLength(withSales.length - 1);

    await page.goto("/store?promo=1");
    // The empty filter offers best-sellers: none of them is barred or carries the campaign badge.
    await expect(page.getByRole("article").first()).toBeVisible();
    await expect(page.locator("article s")).toHaveCount(0);
    await expect(page.getByRole("article").getByText("-30 %")).toHaveCount(0);
    expect((await page.goto("/soldes"))?.status()).toBe(404);
  });

  test("[FO-05.1] a discounted card and the modal show the same barred price and the same badge", async ({ page, request }) => {
    await runSalesNow(ANNOUNCEMENT);
    await refreshCampaignPages(request);

    await page.goto("/store?promo=1");
    const card = page.getByRole("article").first();
    await expect(card.locator("s")).toBeVisible();
    await expect(card.getByText("-30 %")).toBeVisible();
    const shown = (await card.getByText(/FCFA/).first().textContent()) ?? "";

    await (await whenInteractive(card.getByRole("button", { name: "Détails" }))).click();
    const modal = page.getByRole("dialog");
    await expect(modal.locator("s").first()).toBeVisible();
    await expect(modal.getByText("-30 %").first()).toBeVisible();
    await expect(modal.getByText(shown).first()).toBeVisible();
  });

  test("[FO-05.1] the sales page draws the Store product card, with its two buttons, and opens the modal", async ({ page, request }) => {
    await runSalesNow(ANNOUNCEMENT);
    await refreshCampaignPages(request);

    await page.goto("/soldes");
    const products = page.getByRole("list", { name: "Soldes de fin d'année" }).locator("> li");
    await expect(products.first()).toBeVisible();
    for (let index = 0; index < (await products.count()); index += 1) {
      await expect(products.nth(index).locator("s")).toBeVisible();
      await expect(products.nth(index).getByRole("button", { name: /^Commander/ })).toBeVisible();
    }
    await (await whenInteractive(products.first().getByRole("button", { name: "Détails" }))).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expectNoHorizontalScroll(page);
  });
});

test.describe("home sections", () => {
  test("[FO-02.1] ambassadors: a look per consenting ambassador, none whose rights ended, each leading to its profile", async ({ page }) => {
    await page.goto("/");
    const section = page.locator('[data-section="ambassadors"]');

    await expect(section.getByRole("heading", { name: "Ils portent LTDD" })).toBeVisible();
    for (const slug of fixtures.validAmbassadors) {
      await expect(section.locator(`a[href="/ambassadeurs#${slug}"]`)).toBeVisible();
    }
    await expect(section.getByText(fixtures.expiredAmbassador)).toHaveCount(0);
    await expect(section.getByText("Look alpha")).toBeVisible();
    await expect(section.getByRole("link", { name: "Découvrir nos ambassadeurs" })).toHaveAttribute("href", "/ambassadeurs");
    await expectNoHorizontalScroll(page);
  });

  test("[FO-02.1] story and rewards: the award of the home page shows its photo under the neutral dark filter", async ({ page }) => {
    await page.goto("/");
    const section = page.locator('[data-section="story"]');

    await expect(section.getByRole("heading", { name: "Nos récompenses" })).toBeVisible();
    const award = section.getByRole("listitem").filter({ hasText: fixtures.award });
    await expect(award).toBeVisible();
    await expect(award.getByText("Lauréat 2021")).toBeAttached();
    const filter = await award.locator(".reward-media > img").evaluate((image) => getComputedStyle(image).filter);
    expect(filter).toContain("brightness(0.82)");
    await expect(section.getByRole("link", { name: "Voir toutes nos récompenses" })).toHaveAttribute("href", "/rewards");
    await expect(section.getByRole("link", { name: "Lire notre histoire" })).toHaveAttribute("href", "/a-propos");
    await expectNoHorizontalScroll(page);
  });

  test("[FO-02.5] partners: the strip scrolls from right to left, and a click opens the site of the partner in a new tab", async ({ page, context }) => {
    await context.route("https://example.org/**", (route) => route.fulfill({ contentType: "text/html", body: "<title>Partenaire</title>" }));
    await page.goto("/");
    const section = page.locator('[data-section="partners"]');
    const track = section.locator(".marquee-track");

    await expect(section.getByRole("heading", { name: "Ils nous font confiance" })).toBeVisible();
    await expect(track).toBeVisible();
    expect(await track.evaluate((element) => getComputedStyle(element).animationName)).toBe("ltdd-marquee");
    expect(await track.evaluate((element) => getComputedStyle(element).animationPlayState)).toBe("running");

    const link = section.getByRole("link", { name: new RegExp(`Visiter le site de ${fixtures.partnerWithLink}`) }).first();
    await expect(link).toHaveAttribute("target", "_blank");
    const [popup] = await Promise.all([context.waitForEvent("page"), link.dispatchEvent("click")]);
    await expect(popup).toHaveURL("https://example.org/partenaire-e2e");

    await expect(section.getByRole("link", { name: `Voir ${fixtures.partnerWithoutLink.name} sur la page Partenaires` }).first()).toHaveAttribute("href", `/partenaires#${fixtures.partnerWithoutLink.slug}`);
    await expect(section.getByRole("link", { name: "Tous nos partenaires" })).toHaveAttribute("href", "/partenaires");
    await expectNoHorizontalScroll(page);
  });

  test("[FO-02.5] partners: hover pauses the strip and zooms the logo", async ({ page, isMobile }) => {
    test.skip(isMobile, "Hover needs a pointer.");
    await page.goto("/");
    const section = page.locator('[data-section="partners"]');
    const marquee = section.locator(".marquee");
    await marquee.scrollIntoViewIfNeeded();

    // A moving card cannot be targeted: hovering the window stops the strip, then a card inside it is hovered.
    await marquee.hover();
    await expect.poll(() => section.locator(".marquee-track").evaluate((element) => getComputedStyle(element).animationPlayState)).toBe("paused");
    const inside = await section.locator(".partner-card").evaluateAll((cards, windowSelector) => {
      const window = cards[0]?.closest(windowSelector)?.getBoundingClientRect();
      return cards.findIndex((card) => {
        const box = card.getBoundingClientRect();
        return window !== undefined && box.left >= window.left && box.right <= window.right;
      });
    }, ".marquee");
    expect(inside).toBeGreaterThanOrEqual(0);
    const card = section.locator(".partner-card").nth(inside);
    await card.hover();

    await expect.poll(() => card.locator(".partner-logo").evaluate((element) => getComputedStyle(element).transform)).toMatch(/^matrix\(1\.12/);
  });

  test("[FO-02.5] partners: reduced motion stops the strip, which becomes a list to scroll by hand", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const track = page.locator('[data-section="partners"] .marquee-track');

    await expect(track).toBeVisible();
    expect(await track.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
    expect(await page.locator('[data-section="partners"] .marquee').evaluate((element) => getComputedStyle(element).overflowX)).toBe("auto");
    await expectNoHorizontalScroll(page);
  });
});
