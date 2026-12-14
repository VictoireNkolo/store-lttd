-- Data migration (decision of 12 Dec 2026): no X API integration. Delete the stored X application secrets.
-- The `integrations` record keeps the Meta and TikTok credentials untouched.
UPDATE "Setting"
SET "value" = "value" - 'x'
WHERE "key" = 'integrations' AND "value" ? 'x';
