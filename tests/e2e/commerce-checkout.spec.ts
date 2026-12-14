import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, whenInteractive } from "./support/admin";
import { claimVariant, discounted, fcfaText, fillCart, firstZone, orderByReference, randomPhone, submitOrderThroughApi, uniqueIp } from "./support/commerce";

const projectSlot = (name: string) => ({ "mobile-390": 0, "desktop-1440": 1 })[name] ?? 2;

test.describe("cart and WhatsApp order", () => {
  test.beforeEach(async ({ context, page }, testInfo) => {
    await context.setExtraHTTPHeaders({ "x-forwarded-for": uniqueIp(testInfo) });
    await context.route(/https:\/\/(wa\.me|web\.whatsapp\.com)\/.*/, (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "WhatsApp" }));
    page.on("dialog", (dialog) => dialog.dismiss());
  });

  test("[FO-06.2] [FO-06.3] [FO-06.4] [FO-06.6] the order is saved before WhatsApp, with the server prices and the same reference", async ({ page, context }, testInfo) => {
    const slot = projectSlot(testInfo.project.name);
    const sale = await claimVariant({ discounted: true, slot, stock: 9 });
    const regular = await claimVariant({ discounted: false, slot: 10 + slot, stock: 9 });
    const zone = await firstZone();
    await fillCart(page, [
      { variant: sale, quantity: 2 },
      { variant: regular, quantity: 1 },
    ]);

    const lines = page.getByTestId("cart-line");
    await expect(lines).toHaveCount(2);
    const saleLine = lines.filter({ hasText: sale.name });
    await expect(saleLine.getByText(fcfaText(discounted(sale.basePrice))).first()).toBeVisible();
    await expect(saleLine.locator("s")).toContainText(fcfaText(sale.basePrice));
    const itemsTotal = discounted(sale.basePrice) * 2 + regular.basePrice;
    await expect(page.getByTestId("order-total")).toContainText(fcfaText(itemsTotal));
    await expectNoHorizontalScroll(page);

    // [FO-06.2] the cart survives a reload.
    await page.reload();
    await expect(page.getByTestId("cart-line")).toHaveCount(2);

    await (await whenInteractive(page.getByRole("button", { name: "Continuer" }))).click();
    await page.getByLabel("Nom complet").fill("Arnaud Mbarga");
    const phone = randomPhone();
    await page.getByLabel("Téléphone / WhatsApp").fill(`+237 ${phone}`);
    await page.getByLabel("Ville ou quartier").selectOption(zone.id);
    await page.getByLabel("Adresse ou point de repère").fill("Carrefour Tam-tam");
    await expect(page.getByTestId("order-total")).toContainText(fcfaText(itemsTotal + (zone.fee ?? 0)));
    await expectNoHorizontalScroll(page);

    // The server refuses a form sent less than 3 s after the page was shown (anti-spam).
    await page.waitForTimeout(3_000);
    await page.getByRole("button", { name: "Envoyer ma commande sur WhatsApp" }).click();
    const dialog = page.getByRole("dialog", { name: "Confirmer votre commande" });
    await dialog.getByLabel("Je confirme ma commande").check();
    const [popup] = await Promise.all([context.waitForEvent("page"), dialog.getByRole("button", { name: "Valider ma commande" }).click()]);
    await expect(page.getByRole("heading", { name: /Votre commande CMD-\d{6}-\d{4} est prête\./ })).toBeVisible();
    await popup.waitForURL(/wa\.me/);

    const reference = (await page.getByRole("heading", { name: /est prête/ }).textContent())?.match(/CMD-\d{6}-\d{4}/)?.[0] ?? "";
    const order = await orderByReference(reference);
    expect(order?.status).toBe("submitted");
    expect(order?.customerPhone).toBe(`237${phone}`);
    expect(order?.lines.find((line) => line.variantId === sale.variantId)).toMatchObject({ unitPrice: discounted(sale.basePrice), basePrice: sale.basePrice, quantity: 2 });
    const recap = await page.getByTestId("order-recap").textContent();
    expect(recap).toBe(order?.whatsAppMessage);
    expect(recap).toContain(`Référence : ${reference}`);
    expect(popup.url()).toContain(encodeURIComponent(`Référence : ${reference}`));
    await expect(page.getByRole("link", { name: "Rouvrir WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/237679175746\?text=/);
    await expect(page.getByRole("link", { name: "Ouvrir WhatsApp Web" })).toHaveAttribute("href", /^https:\/\/web\.whatsapp\.com\/send\?phone=237679175746/);
    expect(await page.evaluate(() => window.localStorage.getItem("ltdd-panier"))).toBe("[]");
    await expectNoHorizontalScroll(page);
  });

  test("[FO-06.7] no order is saved until the confirmation box is checked and validated; Cancel and Escape close the modal without a request", async ({ page, context }, testInfo) => {
    const variant = await claimVariant({ discounted: false, slot: 50 + projectSlot(testInfo.project.name), stock: 5 });
    const zone = await firstZone();
    await fillCart(page, [{ variant, quantity: 1 }]);
    const orderRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/orders") && request.method() === "POST") orderRequests.push(request.url());
    });

    await (await whenInteractive(page.getByRole("button", { name: "Continuer" }))).click();
    await page.getByLabel("Nom complet").fill("Arnaud Mbarga");
    await page.getByLabel("Téléphone / WhatsApp").fill(`+237 ${randomPhone()}`);
    await page.getByLabel("Ville ou quartier").selectOption(zone.id);
    await page.getByLabel("Adresse ou point de repère").fill("Carrefour Tam-tam");
    await page.waitForTimeout(3_000);

    const send = page.getByRole("button", { name: "Envoyer ma commande sur WhatsApp" });
    const dialog = page.getByRole("dialog", { name: "Confirmer votre commande" });
    const checkbox = dialog.getByLabel("Je confirme ma commande");
    const validate = dialog.getByRole("button", { name: "Valider ma commande" });

    await send.click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(dialog).toContainText("transmise au manager, qui vous recontactera sous peu");
    await expect(checkbox).not.toBeChecked();
    await expect(validate).toBeDisabled();
    await expectNoHorizontalScroll(page);
    for (const control of [dialog.locator("label", { hasText: "Je confirme ma commande" }), validate, dialog.getByRole("button", { name: "Annuler" })]) {
      const box = await control.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }

    // The focus stays inside the modal.
    for (let index = 0; index < 4; index += 1) {
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
    }

    await dialog.getByRole("button", { name: "Annuler" }).click();
    await expect(dialog).toBeHidden();
    await expect(send).toBeFocused();

    await send.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(send).toBeFocused();

    // Re-opened, the box is unchecked again, and checking it enables the validation.
    await send.click();
    await expect(checkbox).not.toBeChecked();
    await checkbox.check();
    await expect(validate).toBeEnabled();
    expect(orderRequests).toEqual([]);

    const [popup] = await Promise.all([context.waitForEvent("page"), validate.click()]);
    await expect(page.getByRole("heading", { name: /Votre commande CMD-\d{6}-\d{4} est prête\./ })).toBeVisible();
    await popup.waitForURL(/wa\.me/);
    expect(orderRequests).toHaveLength(1);
  });

  test("[FO-06.1] [FO-06.5] a line beyond the stock is flagged and blocks the order until corrected", async ({ page }, testInfo) => {
    const variant = await claimVariant({ discounted: false, slot: 20 + projectSlot(testInfo.project.name), stock: 2 });
    await fillCart(page, [{ variant, quantity: 5 }]);

    await expect(page.getByText("Plus que 2 disponible(s) : ajustez la quantité.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continuer" })).toBeDisabled();

    await (await whenInteractive(page.getByRole("button", { name: "Ajuster à 2" }))).click();
    await expect(page.getByRole("button", { name: "Continuer" })).toBeEnabled();
    await expect(page.getByRole("button", { name: `Augmenter la quantité de ${variant.name}` })).toBeDisabled();
  });

  test("[FO-06.5] a sold-out variant is unavailable; an empty cart offers the Store", async ({ page }, testInfo) => {
    const variant = await claimVariant({ discounted: false, slot: 30 + projectSlot(testInfo.project.name), stock: 0 });
    await fillCart(page, [{ variant, quantity: 1 }]);

    await expect(page.getByText("Cet article n'est plus disponible : retirez-le pour continuer.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continuer" })).toBeDisabled();

    await (await whenInteractive(page.getByRole("button", { name: `Retirer ${variant.name}` }))).click();
    await expect(page.getByRole("heading", { name: "Votre panier est vide" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Aller au Store" })).toBeVisible();
  });

  test("[FO-06.3] the server ignores any price sent by the browser and refuses a cross-site or robot submission", async ({ request, baseURL }, testInfo) => {
    const variant = await claimVariant({ discounted: false, slot: 40 + projectSlot(testInfo.project.name), stock: 5 });
    const zone = await firstZone();
    const origin = baseURL ?? "";
    const ip = uniqueIp(testInfo);
    const valid = {
      lines: [{ variantId: variant.variantId, quantity: 1, unitPrice: 1 }],
      customer: { name: "Robot", phone: randomPhone(), email: "", total: 1 },
      fulfillment: { mode: "delivery", zoneId: zone.id, address: "Ici" },
      customerNote: "",
      idempotencyKey: null,
      utm: null,
      website: "",
      startedAt: Date.now() - 60_000,
    };

    expect((await request.post("/api/orders", { data: valid })).status()).toBe(403);
    expect((await request.post("/api/orders", { headers: { origin, "x-forwarded-for": ip }, data: { ...valid, website: "spam" } })).status()).toBe(422);
    expect((await request.post("/api/orders", { headers: { origin, "x-forwarded-for": ip }, data: { ...valid, startedAt: Date.now() } })).status()).toBe(422);

    const accepted = await request.post("/api/orders", { headers: { origin, "x-forwarded-for": ip }, data: valid });
    expect(accepted.status()).toBe(201);
    const { reference } = (await accepted.json()) as { reference: string };
    expect((await orderByReference(reference))?.lines[0]?.unitPrice).toBe(variant.basePrice);

    const again = await submitOrderThroughApi(request, origin, { variant, quantity: 1, zoneId: zone.id, phone: "12345", ip });
    expect(again).toMatchObject({ status: 422, body: { error: "customer" } });
  });
});
