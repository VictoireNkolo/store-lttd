import { expect, test } from "@playwright/test";
import { claimVariant, fillCart, setWhatsappNumber, uniqueIp } from "./support/commerce";

// Changes a global setting (WhatsApp number): run by the `serial-*` projects, alone.
test.describe.configure({ mode: "serial" });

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
