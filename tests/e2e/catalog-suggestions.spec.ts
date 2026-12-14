import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { expectNoHorizontalScroll, logInAs, whenInteractive } from "./support/admin";

// Each viewport edits its own product: the two projects run in parallel on the same database.
function target(testInfo: TestInfo) {
  return testInfo.project.name === "mobile-390"
    ? { ref: "LTDD-CA-004", name: "Casquette snapback Tricolore", slug: "casquette-snapback-tricolore" }
    : { ref: "LTDD-CA-005", name: "Casquette trucker drapeau", slug: "casquette-trucker-drapeau" };
}

async function openEditor(page: Page, ref: string, name: string) {
  await page.goto(`/admin/produits?q=${ref}`);
  await page.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  return page.getByRole("region", { name: "Produits suggérés" });
}

test.describe("hand-picked suggested products (decision of 12 Dec 2026)", () => {
  test("[BO-05] the admin picks, orders and removes suggestions, and the product modal shows them first", async ({ page }, testInfo) => {
    const product = target(testInfo);
    await logInAs(page, "admin", testInfo);
    const section = await openEditor(page, product.ref, product.name);
    const list = section.getByRole("list", { name: "Produits suggérés, dans l’ordre" });

    // A previous run may have left a selection: start from an empty one.
    const remove = section.getByRole("button", { name: /^Retirer / });
    await whenInteractive(section.getByRole("button", { name: "Enregistrer les suggestions" }));
    while ((await remove.count()) > 0) await remove.first().click();

    const picker = section.getByRole("combobox", { name: "Ajouter un produit suggéré" });
    for (const label of ["Sac à dos LTDD (LTDD-SA-012)", "Claquettes Le Temps Coule (LTDD-CH-013)", "Bob LTDD (LTDD-CA-007)"]) {
      await picker.selectOption({ label });
      await section.getByRole("button", { name: "Ajouter", exact: true }).click();
    }
    await expect(picker.locator("option", { hasText: "LTDD-SA-012" })).toHaveCount(0);
    await expect(picker.locator("option", { hasText: product.ref })).toHaveCount(0);

    await section.getByRole("button", { name: "Monter Claquettes Le Temps Coule" }).click();
    await section.getByRole("button", { name: "Retirer Bob LTDD" }).click();
    await expect(list.getByRole("listitem")).toHaveText([/Claquettes Le Temps Coule/, /Sac à dos LTDD/]);
    await expectNoHorizontalScroll(page);

    await section.getByRole("button", { name: "Enregistrer les suggestions" }).click();
    await expect(section.getByText("Suggestions enregistrées.")).toBeVisible();

    await page.reload();
    await expect(page.getByRole("region", { name: "Produits suggérés" }).getByRole("listitem")).toHaveText([/Claquettes Le Temps Coule/, /Sac à dos LTDD/]);

    await page.goto(`/store/produit/${product.slug}`);
    const related = page.getByRole("dialog", { name: product.name }).getByRole("region", { name: "Vous aimerez aussi" });
    const cards = related.getByRole("article");
    await expect(cards).toHaveCount(4);
    await expect(cards.nth(0)).toContainText("Claquettes Le Temps Coule");
    await expect(cards.nth(1)).toContainText("Sac à dos LTDD");
    await expect(cards.nth(0)).toContainText("FCFA");
    await expectNoHorizontalScroll(page);
  });

  test("[BO-02.4] the editor sees the suggestions in read-only mode", async ({ page }, testInfo) => {
    await logInAs(page, "editor", testInfo);
    const section = await openEditor(page, "LTDD-TS-010", "T-shirt Bandeau");

    await expect(section).toBeVisible();
    await expect(section.getByRole("button", { name: "Enregistrer les suggestions" })).toHaveCount(0);
    await expect(section.getByRole("combobox")).toHaveCount(0);
  });
});
