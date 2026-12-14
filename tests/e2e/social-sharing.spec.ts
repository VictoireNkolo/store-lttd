import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, whenInteractive } from "./support/admin";
import { claimVariant, fillCart, firstZone, orderByReference, randomPhone, uniqueIp } from "./support/commerce";
import { shareCount, visitCount } from "./support/social";

const projectSlot = (name: string) => ({ "mobile-390": 100, "desktop-1440": 101 })[name] ?? 102;

async function firstCard(page: Page) {
  await page.goto("/store");
  const card = page.locator("article").filter({ has: page.locator("[data-share-button]") }).first();
  await expect(card).toBeVisible();
  await whenInteractive(card.locator("[data-share-button]"));
  return card;
}

test.describe("brand accounts on the storefront", () => {
  test("[BO-08.5] the footer shows Facebook, opening in a new tab, and hides the accounts without an address", async ({ page }) => {
    await page.goto("/");
    const footer = page.locator("footer");
    const facebook = footer.getByRole("link", { name: /Suivre LTDD sur Facebook/ });
    await expect(facebook).toHaveAttribute("href", /facebook\.com/);
    await expect(facebook).toHaveAttribute("target", "_blank");
    await expect(facebook).toHaveAttribute("rel", /noopener/);
    await expect(footer.getByRole("link", { name: /Suivre LTDD sur Instagram/ })).toHaveCount(0);
    await expect(footer.getByRole("heading", { name: "La chaîne LTDD" })).toHaveCount(0);
    await expectNoHorizontalScroll(page);
  });

  test("[FO-02] the home section « Suivez-nous » shows the account links, and only those with an address", async ({ page }) => {
    await page.goto("/");
    const section = page.locator('[data-section="social"]');
    await expect(section.getByRole("heading", { level: 2 })).toContainText("Rejoignez le mouvement");
    await expect(section.getByText("Suivez-nous")).toBeVisible();
    await expect(section.getByRole("link", { name: /Suivre LTDD sur Facebook/ })).toBeVisible();
    await expect(section.getByRole("link", { name: /Suivre LTDD sur Instagram/ })).toHaveCount(0);
    await expectNoHorizontalScroll(page);
  });

  test("the Contact page and the mobile menu show the same icons", async ({ page }, testInfo) => {
    await page.goto("/contact");
    await expect(page.locator("main").getByRole("link", { name: /Suivre LTDD sur Facebook/ })).toBeVisible();
    if (testInfo.project.name.startsWith("mobile")) {
      await page.goto("/");
      await page.getByRole("button", { name: /Ouvrir le menu/ }).click();
      await expect(page.getByRole("dialog").getByRole("link", { name: /Suivre LTDD sur Facebook/ })).toBeVisible();
    }
  });
});

test.describe("share button", () => {
  test.beforeEach(async ({ context }) => {
    await context.route(/https:\/\/(wa\.me|www\.facebook\.com)\/.*/, (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "ok" }));
  });

  test("[FO-08.1] [FO-08.2] a card menu lists the enabled channels in order; the click does not open the modal; Escape closes and gives the focus back", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.startsWith("mobile"), "the phone opens the native sheet (next test)");
    const card = await firstCard(page);
    const button = card.locator("[data-share-button]");
    await expect(button).toHaveAccessibleName(/^Partager /);
    await button.click();

    const menu = card.getByRole("list", { name: "Options de partage" });
    await expect(menu.locator("[data-share-channel]")).toHaveText(["WhatsApp", "Facebook", "Copier le lien"]);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/store$/);

    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(button).toBeFocused();
  });

  test("[FO-08.1] [FO-08.4] [FO-08.6] WhatsApp opens with the text, the link carrying the utm, and only the default hashtags", async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.name.startsWith("mobile"), "the phone opens the native sheet (next test)");
    const card = await firstCard(page);
    const before = await shareCount("whatsapp");
    await card.locator("[data-share-button]").click();
    const [popup] = await Promise.all([context.waitForEvent("page"), card.locator('[data-share-channel="whatsapp"]').click()]);
    await popup.waitForURL(/wa\.me/);
    const shared = new URL(popup.url()).searchParams.get("text") ?? "";
    expect(shared).toContain("/store/produit/");
    expect(shared).toContain("utm_source=whatsapp&utm_medium=partage&utm_campaign=produit");
    expect(shared).toContain("#LTDD #LeTempsDeDieu");
    expect(shared.toLowerCase()).not.toContain("toujoursbientravailleretattendre");
    await expect.poll(() => shareCount("whatsapp")).toBe(before + 1);
  });

  test("[FO-08.1] Facebook opens the sharer with the address; « Copier le lien » confirms the copy and counts it", async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.name.startsWith("mobile"), "the phone opens the native sheet (next test)");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const card = await firstCard(page);
    await card.locator("[data-share-button]").click();
    const [popup] = await Promise.all([context.waitForEvent("page"), card.locator('[data-share-channel="facebook"]').click()]);
    await popup.waitForURL(/facebook\.com\/sharer/);
    expect(new URL(popup.url()).searchParams.get("u")).toContain("utm_source=facebook");

    const copies = await shareCount("copy");
    await card.locator("[data-share-button]").click();
    await card.locator('[data-share-channel="copy"]').click();
    await expect(card.getByRole("status")).toHaveText("Lien copié");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("utm_source=copie");
    await expect.poll(() => shareCount("copy")).toBe(copies + 1);
  });

  test("[FO-08.1] on a phone the button opens the native sheet with the title, the text and the address", async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.startsWith("mobile"), "native sheet: touch devices only");
    await page.addInitScript(() => {
      (window as unknown as { shared: unknown[] }).shared = [];
      navigator.share = async (data) => {
        (window as unknown as { shared: unknown[] }).shared.push(data);
      };
    });
    const card = await firstCard(page);
    await card.locator("[data-share-button]").click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { shared: unknown[] }).shared.length)).toBe(1);
    const data = await page.evaluate(() => (window as unknown as { shared: { title: string; text: string; url: string }[] }).shared[0]);
    expect(data?.url).toContain("utm_source=natif");
    expect(data?.text).toContain("#LTDD #LeTempsDeDieu");
    expect(data?.title.length).toBeGreaterThan(0);
    await expect(page.getByRole("list", { name: "Options de partage" })).toHaveCount(0);
  });

  test("the product modal and the series page have a share button", async ({ page }) => {
    await page.goto("/series");
    const link = page.locator('a[href^="/series/"]').first();
    await link.click();
    await expect(page.getByRole("button", { name: /^Partager / }).first()).toBeVisible();
    await page.goto("/store");
    const card = page.locator("article").first();
    await whenInteractive(card.getByRole("button", { name: "Détails" }));
    await card.getByRole("button", { name: "Détails" }).click();
    await expect(page.getByRole("dialog").locator("[data-share-button]").first()).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("[FO-08.5] no share button in the order tunnel", async ({ page }, testInfo) => {
    const variant = await claimVariant({ discounted: false, slot: projectSlot(testInfo.project.name), stock: 5 });
    await fillCart(page, [{ variant, quantity: 1 }]);
    await expect(page.getByTestId("cart-line")).toHaveCount(1);
    await expect(page.locator("[data-share-button]")).toHaveCount(0);
    await (await whenInteractive(page.getByRole("button", { name: "Continuer" }))).click();
    await expect(page.getByLabel("Nom complet")).toBeVisible();
    await expect(page.locator("[data-share-button]")).toHaveCount(0);
  });
});

test.describe("origin of the visit", () => {
  test("[FO-08.4] the utm of the landing are remembered, counted once, and sent with the order", async ({ page, context }, testInfo) => {
    test.setTimeout(90_000);
    await context.setExtraHTTPHeaders({ "x-forwarded-for": uniqueIp(testInfo) });
    await context.route(/https:\/\/(wa\.me|web\.whatsapp\.com)\/.*/, (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "WhatsApp" }));
    const source = `e2e${testInfo.project.name.replace(/\W/g, "")}${Date.now().toString(36)}`;
    const visits = await visitCount(source);

    await page.goto(`/?utm_source=${source}&utm_medium=partage&utm_campaign=produit`);
    await expect.poll(() => visitCount(source), { timeout: 30_000 }).toBe(visits + 1);
    await page.goto("/?page=2");
    await page.reload();
    expect(await visitCount(source)).toBe(visits + 1);
    expect(await page.evaluate(() => window.sessionStorage.getItem("ltdd-utm"))).toContain(source);

    const variant = await claimVariant({ discounted: false, slot: projectSlot(testInfo.project.name) + 5, stock: 5 });
    const zone = await firstZone();
    // On a loaded machine the cart provider can write its empty state back after the stored cart was replaced: retry.
    await expect(async () => {
      await fillCart(page, [{ variant, quantity: 1 }]);
      await expect(page.getByTestId("cart-line")).toHaveCount(1, { timeout: 8_000 });
    }).toPass({ timeout: 40_000 });
    await (await whenInteractive(page.getByRole("button", { name: "Continuer" }))).click();
    await page.getByLabel("Nom complet").fill("Client Origine");
    await page.getByLabel("Téléphone / WhatsApp").fill(`+237 ${randomPhone()}`);
    await page.getByLabel("Ville ou quartier").selectOption(zone.id);
    await page.getByLabel("Adresse ou point de repère").fill("Carrefour Tam-tam");
    await page.waitForTimeout(3_000);
    await page.getByRole("button", { name: "Envoyer ma commande sur WhatsApp" }).click();
    const dialog = page.getByRole("dialog", { name: "Confirmer votre commande" });
    await dialog.getByLabel("Je confirme ma commande").check();
    await dialog.getByRole("button", { name: "Valider ma commande" }).click();
    await expect(page.getByRole("heading", { name: /est prête/ })).toBeVisible();

    const reference = (await page.getByRole("heading", { name: /est prête/ }).textContent())?.match(/CMD-\d{6}-\d{4}/)?.[0] ?? "";
    const order = await orderByReference(reference);
    expect(order?.utmSource).toEqual({ utm_source: source, utm_medium: "partage", utm_campaign: "produit" });
  });
});
