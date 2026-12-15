import { expect, test, type Page } from "@playwright/test";
import { logInAs } from "./support/admin";

const PRODUCT = { slug: "t-shirt-main-du-temps", name: "T-shirt Main du Temps" };

// Collects what the browser reports about the policy: `securitypolicyviolation` events and console errors.
async function watchPolicyViolations(page: Page): Promise<() => Promise<string[]>> {
  const consoleMessages: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy|Refused to (?:load|execute|apply|connect|frame)/i.test(message.text())) consoleMessages.push(message.text());
  });
  await page.addInitScript(() => {
    const store: string[] = [];
    (window as unknown as { __cspViolations: string[] }).__cspViolations = store;
    document.addEventListener("securitypolicyviolation", (event) => store.push(`${event.violatedDirective} ${event.blockedURI}`));
  });
  return async () => {
    const events = await page.evaluate(() => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? []);
    return [...consoleMessages, ...events];
  };
}

// Visiting many pages one after the other: the default 30 s is too tight when the whole suite shares the server.
const MANY_PAGES_TIMEOUT_MS = 120_000;

test.describe("security headers", () => {
  test("every page carries the security headers, a nonce-based policy and no framing", async ({ request }) => {
    for (const path of ["/", "/store", `/store/produit/${PRODUCT.slug}`, "/contact", "/admin/connexion", "/maintenance"]) {
      const response = await request.get(path);
      const headers = response.headers();
      const policy = headers["content-security-policy"] ?? "";

      expect(headers["x-content-type-options"], path).toBe("nosniff");
      expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
      expect(headers["permissions-policy"], path).toContain("camera=()");
      expect(headers["x-frame-options"], path).toBe("DENY");
      expect(policy, path).toContain("frame-ancestors 'none'");
      expect(policy, path).toContain("object-src 'none'");
      expect(policy, path).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
      expect(policy, path).not.toContain("unsafe-eval");
      expect(headers["x-powered-by"], path).toBeUndefined();
    }
  });

  test("the nonce changes at each request and the scripts of the page carry it", async ({ request }) => {
    const nonceOf = (policy: string) => /'nonce-([^']+)'/.exec(policy)?.[1] ?? "";
    const first = await request.get("/store");
    const second = await request.get("/store");
    const nonce = nonceOf(first.headers()["content-security-policy"] ?? "");

    expect(nonce).not.toBe("");
    expect(nonce).not.toBe(nonceOf(second.headers()["content-security-policy"] ?? ""));
    const html = await first.text();
    expect(html).toContain(`nonce="${nonce}"`);
  });

  test("the production server sends Strict-Transport-Security", async ({ request }) => {
    const response = await request.get("/");
    expect(response.headers()["strict-transport-security"]).toContain("max-age=");
  });

  test("the harmless scheduled tasks answer with their counters when the secret is given", async ({ request }) => {
    test.skip(!process.env.CRON_SECRET, "CRON_SECRET is not set in .env.");
    const headers = { authorization: `Bearer ${process.env.CRON_SECRET}` };

    expect(await (await request.post("/api/cron/consents", { headers })).json()).toEqual({ ended: expect.any(Number), endingSoon: expect.any(Number) });
    expect(await (await request.post("/api/cron/partners", { headers })).json()).toEqual({ ended: expect.any(Number) });
    const trash = await request.post("/api/cron/trash", { headers });
    expect(trash.status()).toBe(200);
    expect(await trash.json()).toMatchObject({ catalog: expect.any(Number), media: expect.any(Number) });
  });

  test("[security] the storefront triggers no policy violation: home, Store, product modal, cart and contact", async ({ page }) => {
    test.setTimeout(MANY_PAGES_TIMEOUT_MS);
    const violations = await watchPolicyViolations(page);
    for (const path of ["/", "/store", `/store/produit/${PRODUCT.slug}`, "/contact", "/a-propos"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
    }
    await page.goto(`/store/produit/${PRODUCT.slug}`);
    await expect(page.getByRole("dialog", { name: PRODUCT.name })).toBeVisible();
    await page.waitForLoadState("networkidle");

    expect(await violations()).toEqual([]);
  });

  test("[security] the administration triggers no policy violation: login, dashboard, products, orders, media and the rich text editor", async ({ page }, testInfo) => {
    test.setTimeout(MANY_PAGES_TIMEOUT_MS);
    const violations = await watchPolicyViolations(page);
    await logInAs(page, "admin", testInfo);
    for (const path of ["/admin", "/admin/produits", "/admin/medias", "/admin/commandes", "/admin/pages", "/admin/rewards"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
    }
    // The rich text editor (Tiptap) lives in the award form.
    await page.getByText("Ajouter une récompense", { exact: true }).click();
    const editor = page.locator("details[open] form .ProseMirror").first();
    await expect(editor).toBeVisible();
    await editor.click();
    await page.keyboard.type("Texte de présentation");
    await page.waitForLoadState("networkidle");

    expect(await violations()).toEqual([]);
  });

  test("the health route answers without data and without being blocked, and the scheduled tasks refuse a missing secret", async ({ request }) => {
    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    expect(await health.json()).toEqual({ status: "ok", checks: { database: "up" } });
    expect(health.headers()["cache-control"]).toBe("no-store");

    for (const task of ["campaigns", "orders-expiry", "orders-retention", "consents", "partners", "trash", "sessions", "messages-retention", "audit-retention"]) {
      expect((await request.post(`/api/cron/${task}`)).status(), task).toBe(401);
      expect((await request.post(`/api/cron/${task}`, { headers: { authorization: "Bearer wrong" } })).status(), task).toBe(401);
    }
  });
});
