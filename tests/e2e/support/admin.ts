import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";
import { E2E_PASSWORD, e2eEmail, type E2eAccount } from "./accounts";

export async function fillLogin(page: Page, email: string, password: string): Promise<void> {
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByRole("textbox", { name: "Mot de passe", exact: true }).fill(password);
  await Promise.all([
    page.waitForResponse((response) => response.request().method() === "POST"),
    page.getByRole("button", { name: "Se connecter" }).click(),
  ]);
}

export async function logInAs(page: Page, account: E2eAccount, testInfo: TestInfo): Promise<void> {
  await page.goto("/admin/connexion");
  await fillLogin(page, e2eEmail(account, testInfo.project.name), E2E_PASSWORD);
  await expect(page).toHaveURL(/\/admin$/);
}

// A control rendered by the server answers only once React has hydrated it: acting earlier loses the event
// (or submits a form whose action is not attached yet). Wait for React to own the element before using it.
export async function whenInteractive(locator: Locator): Promise<Locator> {
  await expect.poll(() => locator.first().evaluate((element) => Object.keys(element).some((key) => key.startsWith("__reactProps$")))).toBe(true);
  return locator;
}

export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

// Stricter than `expectNoHorizontalScroll`: a mobile browser zooms out to fit a page that is too wide, which hides the
// overflow from `window.innerWidth`. The width of the configured viewport does not move.
export async function expectFitsViewport(page: Page): Promise<void> {
  const width = page.viewportSize()?.width ?? 0;
  const overflow = await page.evaluate((viewportWidth) => document.documentElement.scrollWidth - viewportWidth, width);
  expect(overflow).toBeLessThanOrEqual(0);
}

// Next.js renders its own empty role="alert" route announcer: target the form message.
export function formAlert(page: Page) {
  return page.locator("form [role=alert]");
}

// After a rejected login, React resets the form: wait for it before typing the next attempt.
export async function expectLoginRejected(page: Page, message = "Identifiants incorrects."): Promise<void> {
  await expect(formAlert(page)).toHaveText(message);
  await expect(page.getByRole("textbox", { name: "Mot de passe", exact: true })).toHaveValue("");
}
