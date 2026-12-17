-- A consent is valid until it is withdrawn (decision of 17 Dec 2026): no end date any more.
-- Before the end date goes, the published ambassadors whose image rights already ended are hidden (trash included, so
-- that a restore does not bring them back): without this, they would reappear on the storefront. One journal entry
-- each, without author (the migration).
WITH "hidden" AS (
  UPDATE "Ambassador"
  SET "status" = 'hidden', "updatedAt" = CURRENT_TIMESTAMP
  WHERE "status" = 'published' AND "consentEndDate" IS NOT NULL AND "consentEndDate" <= CURRENT_TIMESTAMP
  RETURNING "id", "name", "slug", "consentEndDate"
)
INSERT INTO "AuditLogEntry" ("id", "userId", "action", "module", "entityType", "entityId", "before", "after", "createdAt")
SELECT
  gen_random_uuid()::text,
  NULL,
  'ambassador.hiddenConsentExpired',
  'ambassadors',
  'ambassador',
  "id",
  jsonb_build_object('name', "name", 'slug', "slug", 'status', 'published', 'consentEndDate', to_jsonb("consentEndDate")),
  jsonb_build_object('name', "name", 'slug', "slug", 'status', 'hidden'),
  CURRENT_TIMESTAMP
FROM "hidden";

ALTER TABLE "Ambassador" DROP COLUMN "consentEndDate";
