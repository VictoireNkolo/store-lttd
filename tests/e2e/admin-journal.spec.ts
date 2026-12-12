import { expect, test } from "@playwright/test";
import { e2eEmail } from "./support/accounts";
import { expectNoHorizontalScroll, logInAs } from "./support/admin";

function today(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Douala" }).format(new Date());
}

function tomorrow(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Douala" }).format(new Date(Date.now() + 24 * 3_600_000));
}

test.describe("admin activity log", () => {
  test.describe("without access to the log", () => {
    for (const account of ["shop", "orders", "editor"] as const) {
      test(`[BO-02.1] the ${account} account gets a 403 on the log and on its export`, async ({ page }, testInfo) => {
        await logInAs(page, account, testInfo);

        const screen = await page.goto("/admin/journal");
        expect(screen?.status()).toBe(403);
        await expect(page.getByRole("heading", { name: "Accès refusé" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Exporter en CSV" })).toHaveCount(0);

        const exported = await page.request.get("/admin/journal/export");
        expect(exported.status()).toBe(403);
        expect(await exported.text()).not.toContain("Date (UTC)");
      });
    }
  });

  test("[BO-10.4] the Super administrator reads who did what and when, with the author", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/journal");

    await expect(page.getByRole("heading", { name: "Journal d'activité", level: 1 })).toBeVisible();
    const entries = page.getByRole("list", { name: "Entrées du journal" }).getByRole("listitem");
    await expect(entries.first()).toBeVisible();
    await expect(entries.filter({ hasText: "Connexion réussie" }).filter({ hasText: "E2E admin" }).first()).toBeVisible();
    await expect(entries.first().locator("time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}T/);
    await expectNoHorizontalScroll(page);
  });

  test("[BO-10.5] the log is filtered by user, module, action and period, and searched", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);
    await page.goto("/admin/journal");
    const entries = page.getByRole("list", { name: "Entrées du journal" }).getByRole("listitem");
    const filters = page.getByRole("search", { name: "Filtres du journal" });

    await filters.getByLabel("Utilisateur", { exact: true }).selectOption({ label: `E2E admin (${e2eEmail("admin", testInfo.project.name)})` });
    await filters.getByLabel("Module", { exact: true }).selectOption({ label: "Connexion" });
    await filters.getByLabel("Type d'action", { exact: true }).selectOption({ label: "Connexion réussie" });
    await filters.getByLabel("Du", { exact: true }).fill(today());
    await filters.getByLabel("Au", { exact: true }).fill(today());
    await filters.getByRole("button", { name: "Filtrer" }).click();

    await expect(page).toHaveURL(/module=auth/);
    await expect(entries.first()).toBeVisible();
    for (const entry of await entries.all()) {
      await expect(entry).toContainText("E2E admin");
      await expect(entry).toContainText("Connexion réussie");
    }
    await expect(filters.getByLabel("Utilisateur", { exact: true })).toHaveValue(/.+/);

    await filters.getByLabel("Du", { exact: true }).fill(tomorrow());
    await filters.getByLabel("Au", { exact: true }).fill(tomorrow());
    await filters.getByRole("button", { name: "Filtrer" }).click();
    await expect(page.getByText("Aucune entrée ne correspond à ces critères.")).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.goto("/admin/journal");
    await filters.getByLabel("Recherche", { exact: true }).fill("auth.login_succeeded");
    await filters.getByRole("button", { name: "Filtrer" }).click();
    await expect(entries.first()).toContainText("auth.login_succeeded");
    await filters.getByLabel("Recherche", { exact: true }).fill("aucune-action-de-ce-nom");
    await filters.getByRole("button", { name: "Filtrer" }).click();
    await expect(page.getByText("Aucune entrée ne correspond à ces critères.")).toBeVisible();
  });

  test("[BO-10.5] the entries cannot be modified or deleted from the screen", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/journal");

    const entries = page.getByRole("list", { name: "Entrées du journal" });
    await expect(entries).toBeVisible();
    for (const name of ["Modifier", "Supprimer", "Enregistrer"]) {
      await expect(page.getByRole("button", { name })).toHaveCount(0);
      await expect(page.getByRole("link", { name })).toHaveCount(0);
    }
    await expect(entries.locator("input, textarea, select, form")).toHaveCount(0);
  });

  test("[BO-10.5] the filtered log is exported as CSV, and the export is itself journaled", async ({ page }, testInfo) => {
    await logInAs(page, "admin", testInfo);

    await page.goto("/admin/journal?module=auth");
    const link = page.getByRole("link", { name: "Exporter en CSV" });
    await expect(link).toHaveAttribute("href", /\/admin\/journal\/export\?module=auth$/);
    const response = await page.request.get((await link.getAttribute("href")) ?? "");

    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/csv");
    expect(response.headers()["content-disposition"]).toContain("attachment");
    const csv = await response.text();
    expect(csv.startsWith("﻿Date (UTC),Utilisateur,E-mail,Module,Action")).toBe(true);
    expect(csv).toContain("auth.login_succeeded");
    expect(csv).not.toContain("settings.updated");

    await page.goto("/admin/journal?action=audit.exported");
    await expect(page.getByRole("list", { name: "Entrées du journal" }).getByText("Journal exporté").first()).toBeVisible();
  });
});
