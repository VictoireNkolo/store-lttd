import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

// Integration tests run against DATABASE_URL_TEST: pending migrations are applied, each test cleans its own tables.
export default function setup(): void {
  if (existsSync(".env")) process.loadEnvFile(".env");

  const testUrl = process.env.DATABASE_URL_TEST;
  if (!testUrl) throw new Error("DATABASE_URL_TEST is not set (see .env.example).");
  if (testUrl === process.env.DATABASE_URL) throw new Error("DATABASE_URL_TEST must differ from DATABASE_URL: the test database is wiped.");

  process.env.DATABASE_URL = testUrl;
  execSync("prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: testUrl },
  });
}
