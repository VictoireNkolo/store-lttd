import { readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";

const MIGRATION = "prisma/schema/migrations/20261217100000_ambassador_consent_without_end_date/migration.sql";
const SCHEMA = "consent_migration_check";

// The migration is already applied to the test database: it is replayed on copies of the two tables it touches, in a
// throwaway schema, with the columns it reads.
describe("migration: consent without end date (decision of 17 Dec 2026)", () => {
  afterAll(async () => {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
    await prisma.$disconnect();
  });

  it("[FO-07.2] hides the published ambassadors whose rights already ended, journals each one, then drops the end date", async () => {
    const statements = readFileSync(MIGRATION, "utf8")
      .split(/;\s*\n/)
      .map((statement) => statement.replace(/^\s*--.*$/gm, "").trim())
      .filter(Boolean);

    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
      await tx.$executeRawUnsafe(`CREATE SCHEMA ${SCHEMA}`);
      await tx.$executeRawUnsafe(`SET LOCAL search_path TO ${SCHEMA}, public`);
      await tx.$executeRawUnsafe(`CREATE TABLE "Ambassador" ("id" TEXT PRIMARY KEY, "name" TEXT, "slug" TEXT, "status" TEXT, "consentEndDate" TIMESTAMP(3), "updatedAt" TIMESTAMP(3))`);
      await tx.$executeRawUnsafe(
        `CREATE TABLE "AuditLogEntry" ("id" TEXT PRIMARY KEY, "userId" TEXT, "action" TEXT, "module" TEXT, "entityType" TEXT, "entityId" TEXT, "before" JSONB, "after" JSONB, "createdAt" TIMESTAMP(3))`,
      );
      await tx.$executeRawUnsafe(`INSERT INTO "Ambassador" VALUES
        ('ended', 'Fini', 'fini', 'published', CURRENT_TIMESTAMP - INTERVAL '2 days', NULL),
        ('future', 'Futur', 'futur', 'published', CURRENT_TIMESTAMP + INTERVAL '2 days', NULL),
        ('open', 'Ouvert', 'ouvert', 'published', NULL, NULL),
        ('draft', 'Brouillon', 'brouillon', 'draft', CURRENT_TIMESTAMP - INTERVAL '2 days', NULL)`);

      for (const statement of statements) await tx.$executeRawUnsafe(statement);

      const ambassadors = await tx.$queryRawUnsafe<{ id: string; status: string }[]>(`SELECT "id", "status" FROM "Ambassador" ORDER BY "id"`);
      const entries = await tx.$queryRawUnsafe<{ userId: string | null; action: string; entityId: string; after: { status: string } }[]>(`SELECT "userId", "action", "entityId", "after" FROM "AuditLogEntry"`);
      const columns = await tx.$queryRawUnsafe<{ column_name: string }[]>(`SELECT column_name FROM information_schema.columns WHERE table_schema = '${SCHEMA}' AND table_name = 'Ambassador'`);
      return { ambassadors, entries, columns: columns.map((column) => column.column_name) };
    });

    expect(result.ambassadors).toEqual([
      { id: "draft", status: "draft" },
      { id: "ended", status: "hidden" },
      { id: "future", status: "published" },
      { id: "open", status: "published" },
    ]);
    expect(result.entries).toEqual([{ userId: null, action: "ambassador.hiddenConsentExpired", entityId: "ended", after: { name: "Fini", slug: "fini", status: "hidden" } }]);
    expect(result.columns).not.toContain("consentEndDate");
  });
});
