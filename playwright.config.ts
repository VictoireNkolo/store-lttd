import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";

if (existsSync(".env")) process.loadEnvFile(".env");
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";

const port = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${port}`;
const SERIAL_SPECS = /.*\.serial\.spec\.ts/;

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  // Argon2 hashing and a server shared by 8 workers: the default 5 s is too tight for an action round trip.
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
    locale: "fr-FR",
    timezoneId: "Africa/Douala",
  },
  projects: [
    {
      name: "mobile-390",
      testIgnore: SERIAL_SPECS,
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      name: "desktop-1440",
      testIgnore: SERIAL_SPECS,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    // Specs that change global state (maintenance mode, WhatsApp number…) run alone, once the others are done:
    // first at 390 px, then at 1440 px.
    {
      name: "serial-390",
      testMatch: SERIAL_SPECS,
      // One worker: these specs share the same global settings.
      workers: 1,
      dependencies: ["mobile-390", "desktop-1440"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      name: "serial-1440",
      testMatch: SERIAL_SPECS,
      // One worker: these specs share the same global settings.
      workers: 1,
      dependencies: ["serial-390"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: `next build && next start --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 600_000,
    // The application under test uses the test database, never the development one.
    env: { DATABASE_URL: process.env.DATABASE_URL_TEST ?? "", APP_URL: baseURL, CONTACT_RATE_LIMIT_MAX: "1000", SOCIAL_EVENT_RATE_LIMIT: "1000", MEDIA_UPLOAD_RATE_LIMIT: "1000", STORAGE_PRIVATE_DIR: resolve(".data/private-uploads") },
  },
});
