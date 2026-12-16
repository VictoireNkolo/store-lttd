import { expect, test, type Page } from "@playwright/test";
import { expectFitsViewport, logInAs, whenInteractive } from "./support/admin";
import { withTestDatabase } from "./support/content-db";
import { uniqueSuffix } from "./support/db";
import { givenTrashedItems, type TrashedFixtures } from "./support/trash-fixtures";

const toast = (page: Page, text: string | RegExp) => page.getByRole("status").filter({ hasText: text });
const entry = (page: Page, name: string) => page.getByTestId("trash-list").getByRole("listitem").filter({ hasText: name });

async function restore(page: Page, name: string): Promise<void> {
  await (await whenInteractive(entry(page, name).getByRole("button", { name: /^Restaurer/ }))).click();
}

test.describe("trash of every module (BO-03.4)", () => {
  let fixtures: TrashedFixtures;
  let suffix: string;

  test.beforeEach(async ({}, testInfo) => {
    suffix = uniqueSuffix(testInfo.project.name);
    fixtures = await givenTrashedItems(suffix);
  });

  test("[BO-03.4] the trash lists the items of every module with their kind, and a campaign is restored", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/corbeille");

    for (const [kind, name] of [
      ["Campagne", fixtures.campaign.name],
      ["Zone de livraison", fixtures.zone.name],
      ["Page", fixtures.page.name],
      ["Partenaire", fixtures.partner.name],
      ["Ambassadeur", fixtures.ambassador.name],
      ["Récompense", fixtures.award.name],
    ] as const) {
      await expect(entry(page, name)).toContainText(kind);
    }
    await expectFitsViewport(page);

    await restore(page, fixtures.campaign.name);
    await expect(toast(page, `« ${fixtures.campaign.name} » est restaurée.`)).toBeVisible();
    const row = await withTestDatabase((prisma) => prisma.campaign.findUniqueOrThrow({ where: { id: fixtures.campaign.id }, select: { deletedAt: true, enabled: true } }));
    expect(row).toEqual({ deletedAt: null, enabled: true });
    await expect(entry(page, fixtures.campaign.name)).toHaveCount(0);
    const journal = await withTestDatabase((prisma) => prisma.auditLogEntry.count({ where: { action: "campaign.restored", entityId: fixtures.campaign.id } }));
    expect(journal).toBe(1);
  });

  test("[BO-03.4] a delivery zone, a partner and an award are restored as they were", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/corbeille");

    await restore(page, fixtures.zone.name);
    await expect(toast(page, `« ${fixtures.zone.name} » est restaurée.`)).toBeVisible();
    await restore(page, fixtures.partner.name);
    await expect(toast(page, `« ${fixtures.partner.name} » est restauré.`)).toBeVisible();
    await restore(page, fixtures.award.name);
    await expect(toast(page, `« ${fixtures.award.name} » est restaurée.`)).toBeVisible();

    const rows = await withTestDatabase(async (prisma) => ({
      zone: await prisma.deliveryZone.findUniqueOrThrow({ where: { id: fixtures.zone.id }, select: { deletedAt: true, status: true } }),
      partner: await prisma.partner.findUniqueOrThrow({ where: { id: fixtures.partner.id }, select: { deletedAt: true, status: true } }),
      award: await prisma.award.findUniqueOrThrow({ where: { id: fixtures.award.id }, select: { deletedAt: true, status: true } }),
    }));
    expect(rows).toEqual({
      zone: { deletedAt: null, status: "published" },
      partner: { deletedAt: null, status: "published" },
      award: { deletedAt: null, status: "draft" },
    });
    await expectFitsViewport(page);
  });

  test("[BO-03.4] a deleted page comes back with the status it had (decision of 16 Dec 2026), and an ambassador without image rights comes back hidden", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/corbeille");

    await restore(page, fixtures.page.name);
    await expect(toast(page, `« ${fixtures.page.name} » est restaurée avec le statut qu'elle avait avant sa suppression.`)).toBeVisible();
    await restore(page, fixtures.ambassador.name);
    await expect(toast(page, /est restauré, mais masqué : les droits à l'image/)).toBeVisible();

    const rows = await withTestDatabase(async (prisma) => ({
      page: await prisma.page.findUniqueOrThrow({ where: { id: fixtures.page.id }, select: { deletedAt: true, status: true } }),
      ambassador: await prisma.ambassador.findUniqueOrThrow({ where: { id: fixtures.ambassador.id }, select: { deletedAt: true, status: true } }),
    }));
    expect(rows).toEqual({ page: { deletedAt: null, status: "published" }, ambassador: { deletedAt: null, status: "hidden" } });
  });

  test("[BO-03.4] an enabled campaign that no longer passes the form checks comes back disabled", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/corbeille");

    await restore(page, fixtures.invalidCampaign.name);
    await expect(toast(page, /est restaurée, mais désactivée/)).toBeVisible();

    const row = await withTestDatabase((prisma) => prisma.campaign.findUniqueOrThrow({ where: { id: fixtures.invalidCampaign.id }, select: { deletedAt: true, enabled: true } }));
    expect(row).toEqual({ deletedAt: null, enabled: false });
  });

  test("[BO-03.4] [BO-02.1] each person sees only the kinds they can read, and restores only those they can manage", async ({ page, browser }, testInfo) => {
    // The orders manager reads no content: the content kinds are not even listed; the delivery zone is readable, not manageable.
    await logInAs(page, "orders", testInfo);
    await page.goto("/admin/corbeille");
    await expect(page.getByRole("heading", { level: 1, name: "Corbeille" })).toBeVisible();
    await expect(entry(page, fixtures.zone.name)).toContainText("Zone de livraison");
    await expect(entry(page, fixtures.zone.name).getByRole("button", { name: /^Restaurer/ })).toHaveCount(0);
    for (const name of [fixtures.campaign.name, fixtures.page.name, fixtures.partner.name, fixtures.ambassador.name, fixtures.award.name]) {
      await expect(page.getByText(name)).toHaveCount(0);
    }
    await expectFitsViewport(page);

    // The editor reads the campaigns but does not manage them, and manages the contents.
    const editorContext = await browser.newContext({ ...testInfo.project.use });
    const editor = await editorContext.newPage();
    await logInAs(editor, "editor", testInfo);
    await editor.goto("/admin/corbeille");
    await expect(entry(editor, fixtures.campaign.name)).toContainText("Campagne");
    await expect(entry(editor, fixtures.campaign.name).getByRole("button", { name: /^Restaurer/ })).toHaveCount(0);
    await expect(entry(editor, fixtures.partner.name).getByRole("button", { name: /^Restaurer/ })).toBeVisible();
    await expect(editor.getByText(fixtures.zone.name)).toHaveCount(0);

    // The refusal is the server's: the restoration of a campaign, replayed with the editor's session, changes nothing.
    const admin = await browser.newContext({ ...testInfo.project.use });
    const adminPage = await admin.newPage();
    await logInAs(adminPage, "admin", testInfo);
    await adminPage.goto("/admin/corbeille");
    const actionRequest = adminPage.waitForRequest((request) => request.method() === "POST" && "next-action" in request.headers());
    await restore(adminPage, fixtures.invalidCampaign.name);
    const actionId = (await actionRequest).headers()["next-action"] as string;
    await admin.close();

    const origin = new URL(editor.url()).origin;
    const response = await editor.request.post("/admin/corbeille", {
      headers: { "next-action": actionId, "content-type": "text/plain;charset=UTF-8", origin },
      data: JSON.stringify(["campaign", fixtures.campaign.id]),
    });
    expect(response.status()).toBe(403);
    const campaign = await withTestDatabase((prisma) => prisma.campaign.findUniqueOrThrow({ where: { id: fixtures.campaign.id }, select: { deletedAt: true } }));
    expect(campaign.deletedAt).not.toBeNull();
    const denied = await withTestDatabase((prisma) => prisma.auditLogEntry.count({ where: { action: "access.denied", module: "campaigns" } }));
    expect(denied).toBeGreaterThan(0);
    await editorContext.close();
  });

  test.afterEach(async () => {
    await withTestDatabase(async (prisma) => {
      // Only this run's rows: the other project runs the same specs at the same time.
      const mine = { endsWith: suffix.toLowerCase() };
      await prisma.campaign.deleteMany({ where: { slug: mine } });
      await prisma.deliveryZone.deleteMany({ where: { name: { endsWith: suffix } } });
      await prisma.page.deleteMany({ where: { slug: mine } });
      await prisma.partner.deleteMany({ where: { slug: mine } });
      await prisma.ambassador.deleteMany({ where: { slug: mine } });
      await prisma.award.deleteMany({ where: { slug: mine } });
    });
  });
});
