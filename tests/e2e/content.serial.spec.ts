import { expect, test } from "@playwright/test";
import { logInAs } from "./support/admin";
import { withTestDatabase } from "./support/content-db";

// These specs change global state (contact settings, published awards): the `serial-*` projects run them alone.
test.describe.configure({ mode: "serial" });

test("[BO-07.4] changing the subjects and the delay of the contact page is reflected on the storefront form", async ({ page }, testInfo) => {
  await logInAs(page, "admin", testInfo);
  await page.goto("/admin/pages?q=contact");
  await page.getByRole("link", { name: "Contact", exact: true }).first().click();

  const subjects = page.getByLabel("Objets proposés");
  const original = await subjects.inputValue();
  const delay = page.getByLabel(/Délai de redirection/);
  const originalDelay = await delay.inputValue();
  const panel = page.locator("details").filter({ hasText: "Formulaire de la page Contact" });

  await subjects.fill(`${original}\nSujet E2E`);
  await delay.fill("5");
  await panel.getByRole("button", { name: "Enregistrer" }).click();
  await expect(panel.page().getByRole("status").filter({ hasText: "Réglages enregistrés." })).toBeVisible();

  await page.goto("/contact");
  await expect(page.getByLabel("Objet").locator("option", { hasText: "Sujet E2E" })).toHaveCount(1);

  await page.goto("/admin/pages?q=contact");
  await page.getByRole("link", { name: "Contact", exact: true }).first().click();
  await page.getByLabel("Objets proposés").fill(original);
  await page.getByLabel(/Délai de redirection/).fill(originalDelay);
  await panel.getByRole("button", { name: "Enregistrer" }).click();
  await expect(panel.page().getByRole("status").filter({ hasText: "Réglages enregistrés." })).toBeVisible();
});

test("[BO-07.4] the contact subjects used by the site buttons cannot be removed", async ({ page }, testInfo) => {
  await logInAs(page, "admin", testInfo);
  await page.goto("/admin/pages?q=contact");
  await page.getByRole("link", { name: "Contact", exact: true }).first().click();
  const panel = page.locator("details").filter({ hasText: "Formulaire de la page Contact" });
  const subjects = page.getByLabel("Objets proposés");
  const original = await subjects.inputValue();

  await subjects.fill("Autre demande");
  await panel.getByRole("button", { name: "Enregistrer" }).click();
  await expect(panel.locator("[role=alert]")).toContainText("doivent rester dans la liste");
  expect(original).toContain("Devenir partenaire");
});

test("[FO-07.3] Rewards answers 404 while no award is published, and works again once one is", async ({ request }) => {
  const restored = await withTestDatabase(async (prisma) => {
    const live = await prisma.award.findMany({ where: { status: "published", deletedAt: null }, select: { id: true } });
    await prisma.award.updateMany({ where: { id: { in: live.map((award) => award.id) } }, data: { status: "draft" } });
    return live.map((award) => award.id);
  });
  try {
    expect((await request.get("/rewards")).status()).toBe(404);
  } finally {
    await withTestDatabase((prisma) => prisma.award.updateMany({ where: { id: { in: restored } }, data: { status: "published" } }));
  }
  if (restored.length > 0) expect((await request.get("/rewards")).status()).toBe(200);
});
