import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { claimVariant, fillCart, setWhatsappNumber, uniqueIp } from "./support/commerce";

// Changes a global setting (WhatsApp number): run by the `serial-*` projects, alone.
test.describe.configure({ mode: "serial" });

const LABEL = "Rappel de livraison sous le total du panier";
const SAVED = "Enregistré.";

test.describe("ordering when the WhatsApp number is missing", () => {
  test.afterEach(async () => {
    await setWhatsappNumber(null);
  });

  test("[FO-06.5] the order button is disabled with the phone number to call, and the API refuses", async ({ page, request, baseURL }, testInfo) => {
    await page.context().setExtraHTTPHeaders({ "x-forwarded-for": uniqueIp(testInfo) });
    const variant = await claimVariant({ discounted: false, slot: testInfo.project.name === "serial-390" ? 70 : 71, stock: 5 });
    await setWhatsappNumber("");

    // The settings reader keeps 5 s of cache.
    await expect
      .poll(
        async () => {
          await fillCart(page, [{ variant, quantity: 1 }]);
          return page.getByText(/Commande momentanément indisponible, contactez-nous au/).count();
        },
        { timeout: 20_000 },
      )
      .toBeGreaterThan(0);
    await expect(page.getByRole("button", { name: "Continuer" })).toBeDisabled();

    const response = await request.post("/api/orders", {
      headers: { origin: baseURL ?? "", "x-forwarded-for": uniqueIp(testInfo) },
      data: {
        lines: [{ variantId: variant.variantId, quantity: 1 }],
        customer: { name: "Client", phone: "677123456", email: "" },
        fulfillment: { mode: "pickup", zoneId: null, address: "" },
        startedAt: Date.now() - 60_000,
      },
    });
    expect(response.status()).toBe(503);
  });
});

test.describe("scheduled tasks", () => {
  test("[BO-09.3] the order expiry task needs the CRON_SECRET", async ({ request }) => {
    expect((await request.post("/api/cron/orders-expiry")).status()).toBe(401);
    expect((await request.post("/api/cron/orders-expiry", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401);
    test.skip(!process.env.CRON_SECRET, "CRON_SECRET is not set in .env.");
    const accepted = await request.post("/api/cron/orders-expiry", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
    expect(accepted.status()).toBe(200);
    expect(await accepted.json()).toHaveProperty("expired");
  });
});

test.describe("delivery reminder of the cart (decision of 17 Dec 2026)", () => {
  test("[FO-06.1] the reminder under the cart total is its own text, edited in /admin/livraison, in the cart page and the drawer", async ({ page }, testInfo) => {
    const variant = await claimVariant({ discounted: false, slot: testInfo.project.name === "serial-390" ? 72 : 73, stock: 5 });
    const reminder = `Rappel E2E ${testInfo.project.name} ${Date.now().toString(36)}`;
    const save = async () => (await whenInteractive(page.locator("form").filter({ has: page.getByLabel(LABEL) }).getByRole("button", { name: "Enregistrer" }))).click();
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/livraison");
    const seeded = await page.getByLabel(LABEL).inputValue();
    expect(seeded).toBe("Zones et tarifs de livraison, retrait gratuit en boutique, conditions d'échange.");
    await page.getByLabel(LABEL).fill(reminder);
    await save();
    await expect(page.getByText(SAVED).first()).toBeVisible();
    await expectNoHorizontalScroll(page);

    await fillCart(page, [{ variant, quantity: 1 }]);
    const reassurance = page.getByTestId("cart-reassurance");
    await expect(reassurance).toContainText(reminder);
    await expect(reassurance.getByRole("link", { name: "Livraison et retours" })).toHaveAttribute("href", "/livraison-retours");
    await page.goto("/store");
    await page.getByRole("button", { name: /panier/i }).first().click();
    await expect(page.getByRole("dialog").getByTestId("cart-reassurance")).toContainText(reminder);
    await expectNoHorizontalScroll(page);

    await page.goto("/admin/livraison");
    await page.getByLabel(LABEL).fill(seeded);
    await save();
    await expect(page.getByText(SAVED).first()).toBeVisible();
  });
});
