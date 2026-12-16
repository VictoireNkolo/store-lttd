import { expect, test, type Page } from "@playwright/test";
import { expectFitsViewport, logInAs, whenInteractive } from "./support/admin";
import { claimVariant, firstZone, randomPhone, submitOrderThroughApi, uniqueIp } from "./support/commerce";
import { anyMediaIds, uniqueSlug, withTestDatabase } from "./support/content-db";

// Confirmations are toasts with the status role; refusals and errors are toasts with the alert role.
const toast = (page: Page, text: string | RegExp) => page.getByRole("status").filter({ hasText: text });
const errorToast = (page: Page, text: string | RegExp) => page.getByRole("alert").filter({ hasText: text });
const projectSlot = (name: string) => ({ "mobile-390": 0, "desktop-1440": 1 })[name] ?? 2;

async function tick(page: Page, name: string): Promise<void> {
  await (await whenInteractive(page.getByRole("checkbox", { name: `Sélectionner ${name}`, exact: true }))).check();
}

async function runBulk(page: Page, action: string, confirmTitle: RegExp | string): Promise<void> {
  const bar = page.getByTestId("bulk-bar");
  await bar.getByRole("button", { name: action, exact: true }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText(confirmTitle);
  await confirm.getByRole("button", { name: action, exact: true }).click();
}

test.describe("[BO-03] the list tools of the other modules", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    await logInAs(page, "admin", testInfo);
  });

  test("[BO-03.2] the orders are searched and sorted through the address, with chips", async ({ page, request, baseURL }, testInfo) => {
    const suffix = uniqueSlug("cmd", testInfo.project.name);
    const variant = await claimVariant({ discounted: false, slot: 70 + projectSlot(testInfo.project.name), stock: 20 });
    const zone = await firstZone();
    const ip = uniqueIp(testInfo);
    const small = await submitOrderThroughApi(request, baseURL ?? "", { variant, quantity: 1, zoneId: zone.id, phone: randomPhone(), name: `Petite ${suffix}`, ip });
    const large = await submitOrderThroughApi(request, baseURL ?? "", { variant, quantity: 3, zoneId: zone.id, phone: randomPhone(), name: `Grande ${suffix}`, ip });
    expect([small.status, large.status]).toEqual([201, 201]);

    await page.goto("/admin/commandes");
    await (await whenInteractive(page.getByRole("searchbox", { name: "Rechercher" }))).fill(suffix);
    await expect(page).toHaveURL(new RegExp(`q=${suffix}`));
    await expect(page.getByTestId("filter-chips").getByRole("link", { name: /Retirer le filtre : Rechercher/ })).toBeVisible();

    await page.goto(`/admin/commandes?etat=tous&q=${suffix}`);
    await page.getByRole("link", { name: /^Trier par Total/ }).click();
    await expect(page).toHaveURL(/tri=total&sens=asc/);
    await expect(page.getByRole("columnheader", { name: /Total/ })).toHaveAttribute("aria-sort", "ascending");
    await expect(page.getByRole("row").nth(1)).toContainText(`Petite ${suffix}`);
    await page.getByRole("link", { name: /^Trier par Total/ }).click();
    await expect(page).toHaveURL(/tri=total&sens=desc/);
    await expect(page.getByRole("row").nth(1)).toContainText(`Grande ${suffix}`);

    await page.getByRole("link", { name: /Retirer le filtre : Rechercher/ }).click();
    await expect(page).not.toHaveURL(/q=/);
    await expectFitsViewport(page);
  });

  test("[BO-03.2] messages are sorted, then marked as handled and archived together, the refused ones explained", async ({ page }, testInfo) => {
    const suffix = uniqueSlug("msg", testInfo.project.name);
    const refs = [`MSG-E2E-${suffix}-1`, `MSG-E2E-${suffix}-2`, `MSG-E2E-${suffix}-3`];
    await withTestDatabase(async (prisma) => {
      const base = { subject: "Autre demande", message: "Un message assez long pour le test.", source: "contact" };
      await prisma.contactMessage.create({ data: { ...base, reference: refs[0] as string, idempotencyKey: `${suffix}-1`, name: `Zoé ${suffix}` } });
      await prisma.contactMessage.create({ data: { ...base, reference: refs[1] as string, idempotencyKey: `${suffix}-2`, name: `Abel ${suffix}` } });
      await prisma.contactMessage.create({ data: { ...base, reference: refs[2] as string, idempotencyKey: `${suffix}-3`, name: `Marc ${suffix}`, status: "archived", archivedAt: new Date() } });
    });

    await page.goto(`/admin/messages?q=${suffix}`);
    await expect(page.getByText("3 résultat(s)")).toBeVisible();
    await expect(page.getByTestId("filter-chips").getByRole("link", { name: /Retirer le filtre : Recherche/ })).toBeVisible();
    await page.getByTestId("sort-bar").getByRole("link", { name: /^Trier par Nom/ }).click();
    await expect(page).toHaveURL(/tri=name&sens=asc/);
    await expect(page.locator("details summary").first()).toContainText(`Abel ${suffix}`);

    await tick(page, refs[0] as string);
    await tick(page, refs[1] as string);
    await expect(page.getByTestId("bulk-bar")).toContainText("2 sélectionné(s)");
    await runBulk(page, "Marquer comme traité", "Marquer 2 message(s) comme traités ?");
    await expect(toast(page, "2 message(s) marqué(s) comme traités.")).toBeVisible();
    const handled = await withTestDatabase((prisma) => prisma.contactMessage.count({ where: { reference: { in: refs }, status: "handled" } }));
    expect(handled).toBe(2);
    const ids = (await withTestDatabase((prisma) => prisma.contactMessage.findMany({ where: { reference: { in: refs } }, select: { id: true } }))).map((message) => message.id);
    const journal = await withTestDatabase((prisma) => prisma.auditLogEntry.count({ where: { action: "contact.message.handled", entityId: { in: ids } } }));
    expect(journal).toBe(2);

    await tick(page, refs[1] as string);
    await tick(page, refs[2] as string);
    await runBulk(page, "Archiver", "Archiver 2 message(s) ?");
    await expect(errorToast(page, `1 message(s) non modifié(s) : ${refs[2]} (changement impossible).`)).toBeVisible();
    const statuses = await withTestDatabase((prisma) => prisma.contactMessage.findMany({ where: { reference: { in: refs } }, orderBy: { reference: "asc" }, select: { status: true } }));
    expect(statuses.map((message) => message.status)).toEqual(["handled", "archived", "archived"]);
    await expectFitsViewport(page);
  });

  test("[BO-03.2] [BO-03.6] pages are published, hidden and deleted together; a system page is refused with its reason", async ({ page }, testInfo) => {
    const suffix = uniqueSlug("pg", testInfo.project.name);
    const titles = [`Page A ${suffix}`, `Page B ${suffix}`];
    const contact = await withTestDatabase(async (prisma) => {
      for (const [index, title] of titles.entries()) {
        await prisma.page.create({ data: { slug: `${suffix}-${index}`, kind: "institutional", status: "draft", title, blocks: [] } });
      }
      return prisma.page.findUniqueOrThrow({ where: { slug: "contact" }, select: { title: true, status: true } });
    });

    await page.goto(`/admin/pages?q=${suffix}`);
    await expect(page.getByText("2 résultat(s)")).toBeVisible();
    await page.getByRole("link", { name: /^Trier par Page/ }).click();
    await expect(page).toHaveURL(/tri=title&sens=asc/);
    await (await whenInteractive(page.getByRole("checkbox", { name: "Sélectionner tous les éléments de la page" }))).check();
    await runBulk(page, "Publier", "Publier 2 page(s) ?");
    await expect(toast(page, "2 page(s) publiée(s) sur la vitrine.")).toBeVisible();
    const published = await withTestDatabase((prisma) => prisma.page.findMany({ where: { slug: { startsWith: suffix } }, select: { status: true, published: true } }));
    expect(published.map((row) => row.status)).toEqual(["published", "published"]);
    expect(published.every((row) => row.published !== null)).toBe(true);
    expect((await page.request.get(`/${suffix}-0`)).status()).toBe(200);
    const pageIds = (await withTestDatabase((prisma) => prisma.page.findMany({ where: { slug: { startsWith: suffix } }, select: { id: true } }))).map((row) => row.id);
    expect(await withTestDatabase((prisma) => prisma.auditLogEntry.count({ where: { action: "page.published", entityId: { in: pageIds } } }))).toBe(2);

    await tick(page, titles[0] as string);
    await runBulk(page, "Masquer", "Masquer 1 page(s) ?");
    await expect(toast(page, "1 page(s) retirée(s) de la vitrine (masquées).")).toBeVisible();
    expect((await page.request.get(`/${suffix}-0`)).status()).toBe(404);

    // A system page goes through the rules of a single action: it can never be hidden.
    await page.goto(`/admin/pages?q=${contact.title}&type=system`);
    await tick(page, contact.title);
    await runBulk(page, "Masquer", "Masquer 1 page(s) ?");
    await expect(errorToast(page, `1 page(s) non modifiée(s) : ${contact.title} (page du système ou d'un module).`)).toBeVisible();
    const untouched = await withTestDatabase((prisma) => prisma.page.findUniqueOrThrow({ where: { slug: "contact" }, select: { status: true } }));
    expect(untouched.status).toBe(contact.status);

    await page.goto(`/admin/pages?q=${suffix}`);
    await (await whenInteractive(page.getByRole("checkbox", { name: "Sélectionner tous les éléments de la page" }))).check();
    await runBulk(page, "Supprimer", "Supprimer 2 page(s) ?");
    await expect(toast(page, "2 page(s) placée(s) dans la corbeille.")).toBeVisible();
    const deleted = await withTestDatabase((prisma) => prisma.page.count({ where: { slug: { startsWith: suffix }, deletedAt: { not: null } } }));
    expect(deleted).toBe(2);
    expect(await withTestDatabase((prisma) => prisma.auditLogEntry.count({ where: { action: "page.deleted", entityId: { in: pageIds } } }))).toBe(2);
    await expectFitsViewport(page);
  });

  test("[BO-03.5] the preview of a page is a signed link that shows the draft, with no way to buy, and expires", async ({ page, context }, testInfo) => {
    const suffix = uniqueSlug("apercu", testInfo.project.name);
    const title = `Brouillon ${suffix}`;
    const created = await withTestDatabase((prisma) => prisma.page.create({ data: { slug: suffix, kind: "institutional", status: "draft", title, lead: "Introduction du brouillon", blocks: [] }, select: { id: true } }));

    await page.goto(`/admin/pages/${created.id}`);
    const [preview] = await Promise.all([context.waitForEvent("page"), page.getByRole("link", { name: /^Aperçu/ }).first().click()]);
    await preview.waitForLoadState();

    await expect(preview).toHaveURL(/\/apercu\/page\/.+/);
    await expect(preview.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(preview.getByTestId("preview-banner")).toContainText("Aperçu non publié");
    await expect(preview.getByRole("button", { name: /Commander|Ajouter au panier/ })).toHaveCount(0);
    await expectFitsViewport(preview);

    const signed = await page.request.get(preview.url());
    expect(signed.headers()["x-robots-tag"]).toContain("noindex");
    expect(signed.headers()["cache-control"]).toContain("no-store");
    expect((await page.request.get(`/${suffix}`)).status()).toBe(404);

    // A forged link, and a link signed for a product, open nothing.
    await preview.goto("/apercu/page/forged.token");
    await expect(preview.getByTestId("preview-expired")).toContainText("Ce lien d'aperçu a expiré");
    const product = await withTestDatabase((prisma) => prisma.product.findFirstOrThrow({ where: { deletedAt: null }, select: { id: true } }));
    await preview.goto(`/admin/produits/${product.id}/apercu`);
    const productToken = preview.url().split("/apercu/produit/")[1] ?? "";
    expect(productToken).not.toBe("");
    await preview.goto(`/apercu/page/${productToken}`);
    await expect(preview.getByTestId("preview-expired")).toBeVisible();
    expect((await page.request.get("/apercu/page/%E0%A4%A")).status()).toBeLessThan(500);
  });

  test("[BO-03.2] partners are sorted and filtered, have no drag handle while filtered, and are published, hidden and deleted together", async ({ page }, testInfo) => {
    const suffix = uniqueSlug("pt", testInfo.project.name);
    const names = [`Zèbre ${suffix}`, `Abri ${suffix}`, `Moka ${suffix}`];
    await withTestDatabase(async (prisma) => {
      const category = await prisma.partnerCategory.findFirstOrThrow();
      for (const [index, name] of names.entries()) {
        await prisma.partner.create({ data: { slug: `${suffix}-${index}`, name, categoryId: category.id, status: "draft", position: 900 + index } });
      }
    });

    await page.goto(`/admin/partenaires?q=${suffix}`);
    await expect(page.getByText("3 résultat(s)")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Monter / })).toHaveCount(0);
    await page.getByTestId("sort-bar").getByRole("link", { name: /^Trier par Nom/ }).click();
    await expect(page).toHaveURL(/tri=name&sens=asc/);
    await expect(page.locator("li details summary").first()).toContainText(`Abri ${suffix}`);

    await tick(page, names[0] as string);
    await tick(page, names[1] as string);
    await runBulk(page, "Publier", "Publier 2 partenaire(s) ?");
    await expect(toast(page, "2 partenaire(s) publié(s).")).toBeVisible();
    await page.goto(`/admin/partenaires?q=${suffix}&statut=published`);
    await expect(page.getByText("2 résultat(s)")).toBeVisible();
    await expect(page.getByTestId("filter-chips").getByRole("link", { name: /Retirer le filtre : Statut/ })).toBeVisible();

    await tick(page, names[1] as string);
    await runBulk(page, "Masquer", "Masquer 1 partenaire(s) ?");
    await expect(toast(page, "1 partenaire(s) masqué(s).")).toBeVisible();

    await page.goto(`/admin/partenaires?q=${suffix}`);
    for (const name of names) await tick(page, name);
    await runBulk(page, "Supprimer", "Supprimer 3 partenaire(s) ?");
    await expect(toast(page, "3 partenaire(s) placé(s) dans la corbeille.")).toBeVisible();
    const rows = await withTestDatabase((prisma) => prisma.partner.findMany({ where: { slug: { startsWith: suffix } }, select: { status: true, deletedAt: true } }));
    expect(rows.every((row) => row.deletedAt !== null)).toBe(true);
    await expectFitsViewport(page);
  });

  test("[BO-06.5] [BO-03.2] an ambassador without consent is never published by a bulk action, and the reason is given", async ({ page }, testInfo) => {
    const suffix = uniqueSlug("amb", testInfo.project.name);
    const [portrait, document] = await anyMediaIds(2);
    const names = [`Avec accord ${suffix}`, `Sans accord ${suffix}`];
    await withTestDatabase(async (prisma) => {
      const base = { portraitId: portrait as string, status: "draft" as const };
      await prisma.ambassador.create({ data: { ...base, slug: `${suffix}-a`, name: names[0] as string, consentDate: new Date("2026-01-10T00:00:00Z"), consentEndDate: new Date("2030-01-10T00:00:00Z"), consentDocumentId: document as string, position: 900 } });
      await prisma.ambassador.create({ data: { ...base, slug: `${suffix}-b`, name: names[1] as string, position: 901 } });
    });

    await page.goto(`/admin/ambassadeurs?q=${suffix}`);
    await tick(page, names[0] as string);
    await tick(page, names[1] as string);
    await runBulk(page, "Publier", "Publier 2 ambassadeur(s) ?");
    await expect(toast(page, "1 ambassadeur(s) publié(s).")).toBeVisible();
    await expect(errorToast(page, `1 ambassadeur(s) non modifié(s) : ${names[1]} (sans accord d'image).`)).toBeVisible();
    const rows = await withTestDatabase((prisma) => prisma.ambassador.findMany({ where: { slug: { startsWith: suffix } }, orderBy: { slug: "asc" }, select: { status: true } }));
    expect(rows.map((row) => row.status)).toEqual(["published", "draft"]);

    await page.goto(`/admin/ambassadeurs?q=${suffix}`);
    for (const name of names) await tick(page, name);
    await runBulk(page, "Supprimer", "Supprimer 2 ambassadeur(s) ?");
    await expect(toast(page, "2 ambassadeur(s) placé(s) dans la corbeille.")).toBeVisible();
    await expectFitsViewport(page);
  });

  test("[BO-06.7] [BO-03.2] an incomplete reward is refused by the bulk publication, with its reason", async ({ page }, testInfo) => {
    const suffix = uniqueSlug("rw", testInfo.project.name);
    const name = `Trophée ${suffix}`;
    await withTestDatabase((prisma) => prisma.award.create({ data: { slug: suffix, name, year: 2020, status: "draft", position: 900 } }));

    await page.goto(`/admin/rewards?q=${suffix}`);
    await tick(page, name);
    await runBulk(page, "Publier", "Publier 1 récompense(s) ?");
    await expect(errorToast(page, `1 récompense(s) non modifiée(s) : ${name} (incomplète).`)).toBeVisible();
    const stored = await withTestDatabase((prisma) => prisma.award.findUniqueOrThrow({ where: { slug: suffix }, select: { status: true } }));
    expect(stored.status).toBe("draft");
    await expectFitsViewport(page);
  });

  test("[BO-03.2] the campaigns and the journal keep their filters and their sort in the address", async ({ page }) => {
    await page.goto("/admin/soldes?statut=active");
    await expect(page.getByTestId("filter-chips").getByRole("link", { name: /Retirer le filtre : .* : En cours/ })).toBeVisible();
    await page.getByRole("link", { name: /^Trier par Campagne/ }).first().click();
    await expect(page).toHaveURL(/statut=active&tri=name&sens=asc/);
    await expectFitsViewport(page);

    await page.goto("/admin/journal?q=auth");
    await expect(page.getByTestId("filter-chips").getByRole("link", { name: /Retirer le filtre : Recherche : auth/ })).toBeVisible();
    await page.getByTestId("sort-bar").getByRole("link", { name: /^Trier par Module/ }).click();
    await expect(page).toHaveURL(/q=auth&tri=module&sens=asc/);
    await page.getByTestId("sort-bar").getByRole("link", { name: /^Trier par Module/ }).click();
    await expect(page).toHaveURL(/tri=module&sens=desc/);
    await expectFitsViewport(page);
  });

  test("[BO-03.3] the Back button of the browser asks before leaving a modified form, and never disturbs a normal navigation", async ({ page }) => {
    const product = await withTestDatabase((prisma) => prisma.product.findFirstOrThrow({ where: { deletedAt: null }, orderBy: { ref: "asc" }, select: { id: true, name: true } }));
    await page.goto("/admin/produits");
    await page.goto(`/admin/produits/${product.id}`);
    const before = await page.evaluate(() => window.history.length);

    // Nothing modified: Back goes back at once.
    await page.goBack();
    await expect(page).toHaveURL(/\/admin\/produits$/);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await page.goForward();
    await expect(page).toHaveURL(new RegExp(`/admin/produits/${product.id}$`));

    const name = await whenInteractive(page.getByRole("textbox", { name: "Nom", exact: true }));
    await name.fill(`${product.name} modifié`);
    await expect.poll(() => page.evaluate(() => window.history.length)).toBeGreaterThan(before);

    await page.goBack();
    const alert = page.getByRole("alertdialog", { name: "Quitter sans enregistrer ?" });
    await expect(alert).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/admin/produits/${product.id}$`));
    await alert.getByRole("button", { name: "Rester sur la page" }).click();
    await expect(name).toHaveValue(`${product.name} modifié`);

    // Staying puts the guard back: the next Back asks again, and leaving really leaves.
    await page.goBack();
    await expect(alert).toBeVisible();
    await alert.getByRole("button", { name: "Quitter sans enregistrer" }).click();
    await expect(page).toHaveURL(/\/admin\/produits$/);
  });
});
