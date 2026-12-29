import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { withTestDatabase } from "./support/content-db";

test.describe("admin catalog referentials", () => {
  test("[BO-05.1] a new category type is created and listed", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const suffix = `${testInfo.project.name === "mobile-390" ? "m" : "d"}${Date.now().toString().slice(-6)}`;

    await page.goto("/admin/categories?onglet=types");
    await (await whenInteractive(page.getByRole("button", { name: "Ajouter", exact: true }))).click();
    const drawer = page.getByRole("dialog", { name: "Ajouter" });
    const form = drawer.locator("form");
    await form.getByLabel("Nom").fill(`Occasion ${suffix}`);
    await form.getByLabel("Adresse (slug)").fill(`occasion-${suffix}`);
    await form.getByRole("button", { name: "Créer" }).click();

    await expect(page.getByRole("status").filter({ hasText: "Enregistré." })).toBeVisible();
    await expect(drawer).toBeHidden();
    await page.reload();
    await expect(page.getByRole("button", { name: `Modifier : Occasion ${suffix}`, exact: true })).toHaveCount(1);
    await expectNoHorizontalScroll(page);
  });

  test("[BO-05.3] a brand and a series created in the admin have their page and their Store filter", async ({ page, isMobile }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    const suffix = `${isMobile ? "m" : "d"}${Date.now().toString().slice(-6)}`;
    const brand = { name: `Maison ${suffix}`, slug: `maison-e2e-${suffix}` };
    const series = { name: `Motif ${suffix}`, slug: `motif-e2e-${suffix}` };
    const create = async (screen: string, fields: { name: string; slug: string }, brandName?: string) => {
      await page.goto(screen);
      await (await whenInteractive(page.getByRole("button", { name: "Ajouter", exact: true }))).click();
      const form = page.getByRole("dialog", { name: "Ajouter" }).locator("form");
      await form.getByRole("textbox", { name: "Nom", exact: true }).fill(fields.name);
      await form.getByLabel("Adresse (slug)").fill(fields.slug);
      if (brandName) await form.getByRole("combobox", { name: "Marque", exact: true }).selectOption({ label: brandName });
      await form.getByRole("button", { name: "Créer" }).click();
      await expect(page.getByRole("status").filter({ hasText: "Enregistré." })).toBeVisible();
    };

    try {
      await create("/admin/series?onglet=marques", brand);
      await create("/admin/series", series, brand.name);

      await page.goto(`/marques/${brand.slug}`);
      await expect(page.getByRole("heading", { name: brand.name, level: 1 })).toBeVisible();
      await page.goto(`/series/${series.slug}`);
      await expect(page.getByRole("heading", { name: series.name, level: 1 })).toBeVisible();
      await expectNoHorizontalScroll(page);

      await page.goto("/store");
      if (isMobile) await (await whenInteractive(page.getByRole("button", { name: /^Filtrer/ }))).click();
      const panel = isMobile ? page.getByRole("dialog", { name: "Filtres" }) : page.locator("div[aria-label='Filtres']");
      await expect(panel.getByRole("checkbox", { name: new RegExp(`^${brand.name}`) })).toBeAttached();
      await expect(panel.getByRole("checkbox", { name: new RegExp(`^${series.name}`) })).toBeAttached();
    } finally {
      await withTestDatabase(async (prisma) => {
        await prisma.series.deleteMany({ where: { slug: series.slug } });
        await prisma.brand.deleteMany({ where: { slug: brand.slug } });
      });
    }
  });

  test("[BO-05.7] a color used by products cannot be deleted, and the reason is explained", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/referentiels");
    await (await whenInteractive(page.getByRole("button", { name: "Modifier : Noir", exact: true }))).click();
    const panel = page.getByRole("dialog", { name: "Noir", exact: true });
    await panel.getByRole("button", { name: "Supprimer" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Supprimer" }).click();

    await expect(panel.getByText(/Suppression impossible : cette couleur est utilisée par \d+ produit\(s\) ou variante\(s\)\./)).toBeVisible();
  });

  test("[BO-05.7] the primary brand LTDD offers no deletion", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/series?onglet=marques");
    const row = page.locator("li").filter({ hasText: "Marque principale" }).first();
    await (await whenInteractive(row.getByRole("button", { name: /^Modifier : / }))).click();
    const panel = page.getByRole("dialog");

    await expect(panel.getByRole("button", { name: "Enregistrer" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Supprimer" })).toHaveCount(0);
  });

  test("[BO-02.1] the editor reads the categories without editing them", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);

    await page.goto("/admin/categories");

    await expect(page.getByText("Consultation seule : votre rôle ne permet pas de modifier ce module.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Ajouter", exact: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Public" })).toBeVisible();
  });
});
