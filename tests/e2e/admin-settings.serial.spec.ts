import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { withTestDatabase } from "./support/content-db";
import { captureServerAction, replayServerAction } from "./support/server-actions";

// These specs change global state (WhatsApp number, maintenance mode): the `serial-*` projects run them alone.
test.describe.configure({ mode: "serial" });

const SEEDED_NUMBER = "237679175746";
const NEW_NUMBER = "237655443322";

async function saveWhatsappNumber(page: Page, number: string): Promise<void> {
  await page.goto("/admin/parametres?onglet=whatsapp");
  await page.getByLabel("Numéro de destination").fill(number);
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Paramètres enregistrés.")).toBeVisible();
}

test.describe("settings that apply everywhere", () => {
  test("[BO-10.1] [BO-10.4] a new WhatsApp number is stored, applied to the public pages and journaled with before and after", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/parametres?onglet=whatsapp");
    await page.getByLabel("Numéro de destination").fill("12345");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.locator("form [role=alert]")).toHaveText("Valeur invalide pour « Numéro de destination ».");

    await saveWhatsappNumber(page, NEW_NUMBER);
    await page.reload();
    await expect(page.getByLabel("Numéro de destination")).toHaveValue(NEW_NUMBER);
    await expect(page.getByRole("link", { name: /Tester sur WhatsApp/ })).toHaveAttribute("href", new RegExp(`^https://wa\\.me/${NEW_NUMBER}\\?text=`));
    await expectNoHorizontalScroll(page);

    // The public maintenance page reads the same setting.
    await page.goto("/maintenance");
    await expect(page.getByRole("link", { name: "Commander sur WhatsApp" })).toHaveAttribute("href", new RegExp(`^https://wa\\.me/${NEW_NUMBER}`));

    await page.goto("/admin/journal?module=settings&action=settings.updated");
    const entry = page.locator("li").filter({ hasText: NEW_NUMBER }).first();
    await expect(entry.getByText("Paramètres modifiés")).toBeVisible();
    await entry.getByText("Modifications").click();
    await expect(entry.getByRole("row", { name: new RegExp(`number\\s+${SEEDED_NUMBER}\\s+${NEW_NUMBER}`) })).toBeVisible();
    await expectNoHorizontalScroll(page);

    await saveWhatsappNumber(page, SEEDED_NUMBER);
  });

  test("[BO-10.2] the maintenance mode shows the 503 page to visitors and the site to the team member", async ({ page, browser, playwright, baseURL }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const visitorRequest = await playwright.request.newContext({ baseURL });

    await page.goto("/admin/parametres?onglet=maintenance");
    await page.getByLabel("Activer la page de maintenance").check();
    await page.getByRole("button", { name: "Enregistrer" }).click();
    const confirmation = page.getByRole("alertdialog");
    await expect(confirmation.getByText("Activer la maintenance ?")).toBeVisible();
    await confirmation.getByRole("button", { name: "Activer la maintenance" }).click();
    await expect(page.getByText("Paramètres enregistrés.")).toBeVisible();
    await expect(page.getByText("Mode maintenance activé")).toBeVisible();

    // The middleware keeps a few seconds of cache: wait for it.
    await expect.poll(async () => (await visitorRequest.get("/")).status(), { timeout: 15_000 }).toBe(503);
    const visitor = await visitorRequest.get("/");
    expect(visitor.headers()["retry-after"]).toBeTruthy();
    expect(await visitor.text()).toContain("Le site revient très vite.");
    expect((await visitorRequest.get("/store")).status()).toBe(503);
    expect((await visitorRequest.get("/admin/connexion")).status()).toBe(200);

    const visitorPage = await (await browser.newContext({ ...testInfo.project.use })).newPage();
    const visitorResponse = await visitorPage.goto("/");
    expect(visitorResponse?.status()).toBe(503);
    await expect(visitorPage.getByRole("heading", { name: "Maintenance en cours" })).toBeVisible();
    await expect(visitorPage.getByText("Le site revient très vite. Commandez sur WhatsApp au 679 175 746.")).toBeVisible();
    await expectNoHorizontalScroll(visitorPage);
    await visitorPage.context().close();

    const teamResponse = await page.goto("/");
    expect(teamResponse?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Le Temps De Dieu n'est pas celui des Hommes.", level: 1 })).toBeVisible();

    await page.goto("/admin/parametres?onglet=maintenance");
    await page.getByLabel("Activer la page de maintenance").uncheck();
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Paramètres enregistrés.")).toBeVisible();
    await expect(page.getByText("Mode maintenance activé")).toHaveCount(0);

    await expect.poll(async () => (await visitorRequest.get("/")).status(), { timeout: 15_000 }).toBe(200);
    await visitorRequest.dispose();
  });

  test("[BO-10.2] [BO-02.3] the Super administrator takes the storefront offline and back online from the dashboard, with a confirmation, a toast and the journal", async ({ page, playwright, baseURL }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const visitorRequest = await playwright.request.newContext({ baseURL });
    const storefrontSwitch = page.getByTestId("storefront-switch");

    await page.goto("/admin");
    await expect(storefrontSwitch.getByText("Vitrine en ligne", { exact: true })).toBeVisible();
    await storefrontSwitch.getByRole("button", { name: "Mettre la vitrine hors ligne" }).click();
    const confirmation = page.getByRole("alertdialog");
    await expect(confirmation.getByText("Mettre la vitrine hors ligne ?")).toBeVisible();
    await confirmation.getByRole("button", { name: "Mettre hors ligne" }).click();
    await expect(page.getByText("La vitrine est hors ligne : les visiteurs voient la page de maintenance.")).toBeVisible();
    await expect(storefrontSwitch.getByText("Vitrine hors ligne", { exact: true })).toBeVisible();
    await expect(page.getByText("Mode maintenance activé")).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expect.poll(async () => (await visitorRequest.get("/")).status(), { timeout: 15_000 }).toBe(503);

    await storefrontSwitch.getByRole("button", { name: "Remettre la vitrine en ligne" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remettre en ligne" }).click();
    await expect(page.getByText("La vitrine est de nouveau en ligne.")).toBeVisible();
    await expect(storefrontSwitch.getByText("Vitrine en ligne", { exact: true })).toBeVisible();
    await expect.poll(async () => (await visitorRequest.get("/")).status(), { timeout: 15_000 }).toBe(200);
    await visitorRequest.dispose();

    await page.goto("/admin/journal?module=settings&action=settings.storefrontOnline");
    await expect(page.getByRole("list", { name: "Entrées du journal" }).getByText("Vitrine remise en ligne").first()).toBeVisible();
  });

  test("[BO-02.3] a shop administrator has no storefront switch, and the server refuses the switch sent with its session", async ({ page, browser, playwright, baseURL }, testInfo) => {
    await logInAs(page, "shop", testInfo);
    await page.goto("/admin");
    await expect(page.getByTestId("storefront-switch")).toHaveCount(0);

    // The "offline" switch the Super administrator would send, replayed with the shop administrator's session.
    const adminContext = await browser.newContext({ ...testInfo.project.use });
    const admin = await adminContext.newPage();
    await logInAs(admin, "admin", testInfo);
    await admin.goto("/admin");
    await (await whenInteractive(admin.getByTestId("storefront-switch").getByRole("button", { name: "Mettre la vitrine hors ligne" }))).click();
    const confirm = admin.getByRole("alertdialog").getByRole("button", { name: "Mettre hors ligne" });
    const action = await captureServerAction(admin, () => confirm.click());
    await adminContext.close();
    const denials = () => withTestDatabase((prisma) => prisma.auditLogEntry.count({ where: { action: "access.denied", module: "settings" } }));
    const deniedBefore = await denials();

    expect((await replayServerAction(page, action)).status()).toBe(403);
    expect(await denials()).toBeGreaterThan(deniedBefore);
    const visitorRequest = await playwright.request.newContext({ baseURL });
    expect((await visitorRequest.get("/")).status()).toBe(200);
    await visitorRequest.dispose();
  });

  test("[BO-01.4] the session idle delay is bounded, applies to the session warning and is restored", async ({ page, browser }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const delay = page.getByLabel("Délai d'inactivité de la session (minutes)");
    const save = async (minutes: string) => {
      await page.goto("/admin/parametres?onglet=securite");
      await delay.fill(minutes);
      await page.getByRole("button", { name: "Enregistrer" }).click();
    };

    await save("241");
    await expect(page.locator("form [role=alert]")).toHaveText("Valeur invalide pour « Délai d'inactivité de la session (minutes) ».");
    await save("4");
    await expect(page.locator("form [role=alert]")).toHaveText("Valeur invalide pour « Délai d'inactivité de la session (minutes) ».");

    await save("5");
    await expect(page.getByText("Paramètres enregistrés.")).toBeVisible();
    await expectNoHorizontalScroll(page);

    try {
      // With a 5 minute delay the warning shows after 3 minutes (2 minutes before the expiry).
      await page.clock.install();
      await page.goto("/admin");
      await expect(page.getByRole("alertdialog")).toHaveCount(0);
      await page.clock.fastForward("03:05");
      await expect(page.getByRole("alertdialog").getByText("Votre session va expirer")).toBeVisible();
    } finally {
      const restore = await (await browser.newContext({ ...testInfo.project.use })).newPage();
      await logInAs(restore, "admin", testInfo);
      await restore.goto("/admin/parametres?onglet=securite");
      await restore.getByLabel("Délai d'inactivité de la session (minutes)").fill("30");
      await restore.getByRole("button", { name: "Enregistrer" }).click();
      await expect(restore.getByRole("status").filter({ hasText: "Paramètres enregistrés." })).toBeVisible();
      await restore.context().close();
    }
  });

  test("[D12] the retention durations are edited by the Super administrator, the journal cannot outlive the orders, and they are restored", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const orders = page.getByLabel("Conservation des commandes (mois)");
    const journal = page.getByLabel("Conservation du journal (mois)");
    const save = async (ordersMonths: string, auditMonths: string) => {
      await page.goto("/admin/parametres?onglet=conservation");
      await orders.fill(ordersMonths);
      await journal.fill(auditMonths);
      await page.getByRole("button", { name: "Enregistrer" }).click();
    };

    await save("6", "12");
    await expect(page.locator("form [role=alert]")).toHaveText("Valeur invalide pour « Conservation du journal (mois) ».");
    await expectNoHorizontalScroll(page);

    try {
      await save("8", "6");
      await expect(page.getByText("Paramètres enregistrés.")).toBeVisible();
      await page.reload();
      await expect(orders).toHaveValue("8");
    } finally {
      await save("12", "12");
      await expect(page.getByText("Paramètres enregistrés.")).toBeVisible();
    }
  });
});
