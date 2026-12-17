import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { givenEditableProduct, variantsOf } from "./support/catalog-fixtures";
import { withTestDatabase } from "./support/content-db";
import { uniqueSuffix } from "./support/db";
import { claimVariant, firstZone, orderByReference, randomPhone, stockOf, submitOrderThroughApi, uniqueIp } from "./support/commerce";

const projectSlot = (name: string) => ({ "mobile-390": 0, "desktop-1440": 1 })[name] ?? 2;

test.describe("orders administration", () => {

  test("[BO-09.1] [BO-09.2] [BO-09.4] [BO-09.5] [BO-04.1] an order from the storefront is found, adjusted, confirmed and delivered", async ({ page, request, baseURL }, testInfo) => {
    const variant = await claimVariant({ discounted: false, slot: 50 + projectSlot(testInfo.project.name), stock: 6 });
    const zone = await firstZone();
    const phone = randomPhone();
    const { status, body } = await submitOrderThroughApi(request, baseURL ?? "", { variant, quantity: 2, zoneId: zone.id, phone, name: "Cliente Admin E2E", ip: uniqueIp(testInfo) });
    expect(status, JSON.stringify(body)).toBe(201);
    const reference = body.reference ?? "";
    expect(reference).toMatch(/^CMD-\d{6}-\d{4}$/);

    await logInAs(page, "orders", testInfo);
    // [BO-04.1] the dashboard counts it; the top bar shows the orders to confirm.
    await expect(page.getByTestId("orders-to-confirm")).toBeVisible();
    await expect(page.getByTestId("orders-counter")).toBeVisible();

    // [BO-09.5] search by phone in another format.
    await page.goto(`/admin/commandes?q=${encodeURIComponent(`+237 ${phone.slice(0, 3)} ${phone.slice(3)}`)}`);
    await (await whenInteractive(page.getByRole("link", { name: reference, exact: true }))).click();
    await expect(page.getByRole("heading", { name: reference, level: 1 })).toBeVisible();
    await expect(page.getByTestId("order-message")).toContainText(`Référence : ${reference}`);
    await expectNoHorizontalScroll(page);

    // [BO-09.4] adjust before confirmation.
    await page.getByLabel("Frais de livraison (FCFA, vide = à confirmer)").fill("2000");
    await page.getByLabel(/^Quantité · /).fill("1");
    await (await whenInteractive(page.getByRole("button", { name: "Recalculer et enregistrer" }))).click();
    await expect(page.getByText("Commande ajustée.")).toBeVisible();
    await expect.poll(async () => (await orderByReference(reference))?.total).toBe(variant.basePrice + 2_000);

    // [BO-09.2] confirming decrements the stock.
    await (await whenInteractive(page.getByRole("button", { name: "Confirmer" }))).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Confirmer" }).click();
    await expect(page.getByText("État mis à jour.")).toBeVisible();
    expect(await stockOf(variant.variantId)).toBe(5);

    await (await whenInteractive(page.getByRole("button", { name: "Passer en préparation" }))).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Passer en préparation" }).click();
    await expect(page.getByTestId("order-history")).toContainText("En préparation");
    await (await whenInteractive(page.getByRole("button", { name: "Marquer comme livrée" }))).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Marquer comme livrée" }).click();
    await expect(page.getByText("Cette commande est close : aucun changement d'état possible.")).toBeVisible();

    // [BO-09.1] complete history, with the author.
    const order = await orderByReference(reference);
    expect(order?.history.map((entry) => entry.status)).toEqual(["submitted", "confirmed", "preparing", "delivered"]);
    expect(order?.history[1]?.authorName).toBe("E2E orders");
    await expectNoHorizontalScroll(page);
  });

  test("[BO-09.2] a confirmation is refused when the stock became insufficient", async ({ page, request, baseURL }, testInfo) => {
    const variant = await claimVariant({ discounted: false, slot: 60 + projectSlot(testInfo.project.name), stock: 1 });
    const zone = await firstZone();
    const { status, body } = await submitOrderThroughApi(request, baseURL ?? "", { variant, quantity: 1, zoneId: zone.id, phone: randomPhone(), ip: uniqueIp(testInfo) });
    expect(status, JSON.stringify(body)).toBe(201);
    const reference = body.reference ?? "";
    await claimVariant({ discounted: false, slot: 60 + projectSlot(testInfo.project.name), stock: 0 });

    await logInAs(page, "admin", testInfo);
    await page.goto(`/admin/commandes?q=${reference}`);
    await page.getByRole("link", { name: reference, exact: true }).click();
    await (await whenInteractive(page.getByRole("button", { name: "Confirmer" }))).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Confirmer" }).click();

    await expect(page.getByText("Confirmation refusée, stock insuffisant :")).toBeVisible();
    expect((await orderByReference(reference))?.status).toBe("submitted");
  });

  test("[BO-09.8] the order list exports the filtered orders as CSV", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/commandes?etat=tous");
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Exporter en CSV" }).click()]);
    expect(download.suggestedFilename()).toMatch(/^commandes-ltdd-\d{4}-\d{2}-\d{2}\.csv$/);
  });
});

test.describe("campaigns and delivery administration", () => {
  test("[BO-06.1] creates a scheduled campaign, previews it and duplicates it as a disabled copy", async ({ page }, testInfo) => {
    await logInAs(page, "shop", testInfo);
    const name = `Flash E2E ${testInfo.project.name} ${Date.now().toString(36)}`;

    await page.goto("/admin/soldes/nouveau");
    await page.getByRole("textbox", { name: "Nom", exact: true }).fill(name);
    await page.getByLabel("Valeur").fill("15");
    await page.getByLabel("Début (heure de Douala)").fill("2030-01-10T10:00");
    await page.getByLabel("Fin (heure de Douala)").fill("2030-01-12T10:00");
    await page.getByLabel("Active", { exact: true }).check();
    await (await whenInteractive(page.getByRole("button", { name: "Enregistrer" }))).click();

    await expect(page).toHaveURL(/\/admin\/soldes\/[a-z0-9]+\?cree=1/);
    await expect(page.getByText("Campagne créée.")).toBeVisible();
    await expect(page.getByText("Programmée").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Aperçu avant activation" })).toBeVisible();
    await expectNoHorizontalScroll(page);

    await (await whenInteractive(page.getByRole("button", { name: "Dupliquer" }))).click();
    await expect(page.getByText("Campagne dupliquée : la copie est désactivée.")).toBeVisible();
    await expect(page.getByRole("heading", { name: `${name} (copie)` })).toBeVisible();
    await expect(page.getByText("Désactivée").first()).toBeVisible();

    await page.goto("/admin/soldes");
    await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  });

  test("[BO-05 §7] deleting the only variant a campaign targets deactivates it, with the reason « Cibles supprimées »", async ({ page }, testInfo) => {
    const suffix = uniqueSuffix(testInfo.project.name);
    const product = await givenEditableProduct(suffix);
    const small = product.variants.find((variant) => variant.size === "S");
    if (!small) throw new Error("The editable product has no S variant.");
    const name = `Cibles E2E ${suffix}`;
    const campaign = await withTestDatabase((prisma) =>
      prisma.campaign.create({
        data: { name, slug: `cibles-e2e-${suffix.toLowerCase()}`, discountType: "percentage", value: 10, scope: "variants", enabled: true, startsAt: new Date("2030-01-10T09:00:00Z"), endsAt: new Date("2030-01-12T09:00:00Z"), targets: { create: [{ targetId: small.id }] } },
      }),
    );
    await logInAs(page, "admin", testInfo);

    await page.goto(`/admin/produits/${product.id}`);
    const panel = await whenInteractive(page.locator("summary", { hasText: "SKU et prix par variante" }));
    await panel.focus();
    await page.keyboard.press("Enter");
    await (await whenInteractive(page.getByRole("listitem", { name: /· S$/ }).getByRole("button", { name: /Supprimer la combinaison/ }))).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer la combinaison" }).click();
    await expect(page.getByText("Combinaison supprimée. 1 campagne(s) désactivée(s) : cibles supprimées.")).toBeVisible();
    await expect.poll(async () => (await variantsOf(product.id)).map((variant) => variant.size)).toEqual(["M"]);
    expect(await withTestDatabase((prisma) => prisma.campaign.findUniqueOrThrow({ where: { id: campaign.id } }))).toMatchObject({ enabled: false });

    await page.goto(`/admin/soldes?q=${encodeURIComponent(name)}`);
    const row = page.getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });
    await expect(row.getByText("Cibles supprimées")).toBeVisible();
    await expect(row.getByText("Désactivée")).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto(`/admin/soldes/${campaign.id}`);
    await expect(page.getByText(/^Cibles supprimées : tous les articles/)).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("[BO-09.7] adds a delivery zone « à confirmer »", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const name = `Zone E2E ${testInfo.project.name} ${Date.now().toString(36)}`;

    await page.goto("/admin/livraison");
    await page.locator("summary").filter({ hasText: "Ajouter une zone" }).click();
    const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Ajouter une zone" }) });
    await form.getByLabel("Nom").fill(name);
    await form.getByLabel("Délai indicatif").fill("À confirmer");
    await (await whenInteractive(form.getByRole("button", { name: "Ajouter une zone" }))).click();
    await expect(page.getByText("Zone enregistrée.")).toBeVisible();

    await page.reload();
    await expect(page.locator("summary").filter({ hasText: name })).toContainText("À confirmer");
    await expectNoHorizontalScroll(page);
  });
});

test.describe("commerce rights by role", () => {
  test("[BO-02.1] [BO-04.4] the order manager handles orders, reads delivery, and has no campaigns", async ({ page }, testInfo) => {
    await logInAs(page, "orders", testInfo);
    await expect(page.getByTestId("dashboard-campaigns")).toHaveCount(0);

    expect((await page.goto("/admin/commandes"))?.status()).toBe(200);
    await page.goto("/admin/livraison");
    await expect(page.getByText("Consultation seule : votre rôle ne permet pas de modifier ce module.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Ajouter une zone" })).toHaveCount(0);

    const response = await page.goto("/admin/soldes");
    expect(response?.status()).toBe(403);
    await expect(page.getByRole("heading", { name: "Accès refusé" })).toBeVisible();
  });

  test("[BO-02.1] [BO-02.4] [BO-04.4] the editor reads the campaigns only and never sees the orders", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);
    await expect(page.getByText("Commandes du jour")).toHaveCount(0);
    await expect(page.getByTestId("orders-counter")).toHaveCount(0);

    await page.goto("/admin/soldes");
    await expect(page.getByText("Consultation seule : votre rôle ne permet pas de modifier ce module.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Créer une campagne" })).toHaveCount(0);
    expect((await page.goto("/admin/soldes/nouveau"))?.status()).toBe(403);

    for (const path of ["/admin/commandes", "/admin/livraison", "/admin/commandes/export"]) {
      expect((await page.goto(path).catch(() => null))?.status() ?? 403).toBe(403);
    }
  });
});
