import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs } from "./support/admin";
import { uniqueSlug, withTestDatabase } from "./support/content-db";

test.describe("[BO-04] dashboard", () => {
  test("[BO-04.1] the figures are counted up when they appear, and shown at once in reduced motion", async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await logInAs(page, "admin", testInfo);

    const kpis = page.getByTestId("dashboard-kpis");
    await expect(kpis).toBeVisible();
    const first = kpis.locator("a, div").filter({ hasText: "Commandes du jour" }).first();
    const animated = first.locator("[aria-hidden=true]").first();
    const final = first.locator(".sr-only").first();
    await expect(animated).toHaveText((await final.textContent()) ?? "");
  });

  test("[BO-04.5] the indicators are on two columns at 390 px and nothing overflows", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    const kpis = page.getByTestId("dashboard-kpis").locator("> *");
    await expect(kpis.first()).toBeVisible();
    if (testInfo.project.name === "mobile-390") {
      const [first, second, third] = await Promise.all([0, 1, 2].map((index) => kpis.nth(index).boundingBox()));
      expect(first?.y).toBe(second?.y);
      expect(third?.y).toBeGreaterThan(first?.y ?? 0);
    }
    await expectNoHorizontalScroll(page);
  });

  test("[BO-04.3] a variant that reaches zero appears in the stock alerts", async ({ page }, testInfo) => {
    const suffix = uniqueSlug("dash", testInfo.project.name);
    const name = `Rupture ${suffix}`;
    const productId = await withTestDatabase(async (prisma) => {
      const brand = await prisma.brand.findFirstOrThrow({ where: { deletedAt: null } });
      const chart = await prisma.sizeChart.findFirstOrThrow();
      const color = await prisma.color.findFirstOrThrow();
      const product = await prisma.product.create({ data: { ref: suffix.toUpperCase(), slug: suffix, name, brandId: brand.id, sizeChartId: chart.id, basePrice: 1000 } });
      await prisma.variant.create({ data: { productId: product.id, colorId: color.id, size: "M", sku: `${suffix}-M`, stock: 0, enabled: true } });
      return product.id;
    });
    try {
      await logInAs(page, "admin", testInfo);
      await expect(page.getByTestId("stock-alerts")).toContainText(name);
    } finally {
      await withTestDatabase(async (prisma) => {
        await prisma.variant.deleteMany({ where: { productId } });
        await prisma.product.delete({ where: { id: productId } });
      });
    }
  });

  test("[BO-04.4] a role without access to a module sees neither its indicator nor its block", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);

    await expect(page.getByRole("heading", { level: 1, name: "Tableau de bord" })).toBeVisible();
    await expect(page.getByText("Commandes du jour")).toHaveCount(0);
    await expect(page.getByTestId("orders-to-confirm")).toHaveCount(0);
    await expect(page.getByTestId("messages-to-process")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Commandes à confirmer" })).toHaveCount(0);
  });

  test("the storefront at a glance and the items to watch are shown, each one leading to its screen", async ({ page }, testInfo) => {
    const suffix = uniqueSlug("watch", testInfo.project.name);
    const productId = await withTestDatabase(async (prisma) => {
      const brand = await prisma.brand.findFirstOrThrow({ where: { deletedAt: null } });
      const chart = await prisma.sizeChart.findFirstOrThrow();
      return (await prisma.product.create({ data: { ref: suffix.toUpperCase(), slug: suffix, name: `Brouillon ${suffix}`, brandId: brand.id, sizeChartId: chart.id, basePrice: 1000, status: "draft" } })).id;
    });
    try {
      await logInAs(page, "admin", testInfo);

      await expect(page.getByTestId("storefront-glance")).toContainText("Sections de l'accueil actives");
      await expect(page.getByRole("link", { name: "Ouvrir la vitrine" })).toHaveAttribute("target", "_blank");
      const watch = page.getByTestId("dashboard-watch");
      await expect(watch.getByRole("link", { name: /produit\(s\) en brouillon/ })).toHaveAttribute("href", "/admin/produits?statut=draft");
      await expectNoHorizontalScroll(page);
    } finally {
      await withTestDatabase((prisma) => prisma.product.delete({ where: { id: productId } }));
    }
  });
});
