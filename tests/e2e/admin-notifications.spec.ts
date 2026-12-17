import { expect, test } from "@playwright/test";
import { e2eEmail } from "./support/accounts";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";
import { givenEditableProduct } from "./support/catalog-fixtures";
import { withTestDatabase } from "./support/content-db";
import { uniqueSuffix } from "./support/db";

test.describe("notification centre of the administration (decision of 17 Dec 2026)", () => {
  test("[BO-09.9] a variant sold out by hand notifies the team: counter, panel, open (read, leads to the product), mark all as read", async ({ page }, testInfo) => {
    const suffix = uniqueSuffix(testInfo.project.name);
    const product = await givenEditableProduct(suffix);
    const colorName = await withTestDatabase(async (prisma) => (await prisma.variant.findFirstOrThrow({ where: { productId: product.id }, select: { color: { select: { name: true } } } })).color.name);
    const text = `Rupture de stock : ${product.name}`;
    await logInAs(page, "orders", testInfo);

    await page.goto(`/admin/produits?q=${encodeURIComponent(product.name)}`);
    await page.getByText("Stock par couleur et par taille").first().click();
    const cell = page.getByRole("spinbutton", { name: `Stock ${colorName} S` });
    await cell.fill("0");
    await cell.blur();
    await expect(page.getByText("Stock enregistré.")).toBeVisible();

    await page.reload();
    const bell = page.getByTestId("notification-bell");
    const button = bell.getByRole("button", { name: /^Notifications, \d+ non lue\(s\)$/ });
    await expect(button).toBeVisible();
    await expect(bell.getByTestId("notification-count")).toBeVisible();
    await expect(page.getByTestId("notification-panel")).toBeHidden();
    await button.click();
    await expect(page.getByTestId("notification-panel")).toBeVisible();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    const item = bell.getByRole("button", { name: new RegExp(`^${text}.*\\(Non lue\\)`) });
    await expect(item).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.keyboard.press("Escape");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button).toBeFocused();
    await expect(page.getByTestId("notification-panel")).toBeHidden();

    await button.click();
    await (await whenInteractive(item)).click();
    await expect(page).toHaveURL(new RegExp(`/admin/produits/${product.id}$`));
    await page.getByTestId("notification-bell").getByRole("button", { name: /^Notifications/ }).first().click();
    await expect(page.getByTestId("notification-bell").getByRole("button", { name: new RegExp(`^${text}`) }).first()).not.toContainText("Non lue");

    await withTestDatabase(async (prisma) => {
      const user = await prisma.user.findUniqueOrThrow({ where: { email: e2eEmail("orders", testInfo.project.name) }, select: { id: true } });
      await prisma.adminNotification.create({ data: { userId: user.id, kind: "stock.lowStock", permission: "stock", subjectKey: `e2e-${suffix}`, data: { product: product.name, sku: "E2E-SKU", stock: 1 }, href: `/admin/produits/${product.id}` } });
    });
    await page.reload();
    await page.getByTestId("notification-bell").getByRole("button", { name: /^Notifications, \d+ non lue\(s\)$/ }).click();
    await page.getByTestId("notification-bell").getByRole("button", { name: "Tout marquer comme lu" }).click();
    await expect(page.getByText("Toutes vos notifications sont marquées comme lues.")).toBeVisible();
    await expect(page.getByTestId("notification-bell").getByRole("button", { name: new RegExp(`^Stock faible : ${product.name}`) })).not.toContainText("Non lue");
    await expectNoHorizontalScroll(page);
  });

  test("[BO-09.9] the bell sits in the top bar of every role, without horizontal scroll", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);
    await page.goto("/admin");
    await expect(page.getByTestId("notification-bell").getByRole("button", { name: /^Notifications/ })).toBeVisible();
    await expect(page.getByTestId("notification-panel")).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
});
