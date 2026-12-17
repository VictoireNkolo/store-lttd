import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// The migrations are the only source of the database, and some of what they create cannot be described by Prisma (the
// partial unique index of the unread notifications): a `prisma migrate dev` must never see a gap and drop it.
describe("Prisma schema against the migrated test database", () => {
  it("has no drift: migrate diff from the database to the schema is empty", () => {
    const script = execSync(`prisma migrate diff --from-url "${process.env.DATABASE_URL}" --to-schema-datamodel prisma/schema --script`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

    expect(script.trim()).toBe("-- This is an empty migration.");
  }, 60_000);
});
