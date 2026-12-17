-- The delivery reminder under the cart total becomes its own administered text (decision of 17 Dec 2026).
ALTER TABLE "DeliveryOptions" ADD COLUMN "cartReassurance" TEXT NOT NULL DEFAULT '';

-- Data: prefilled with what the cart shows today, the published introduction of the "Livraison et retours" page.
UPDATE "DeliveryOptions" AS options
SET "cartReassurance" = page."published"->>'lead'
FROM "Page" AS page
WHERE page."slug" = 'livraison-retours'
  AND page."status" = 'published'
  AND page."deletedAt" IS NULL
  AND COALESCE(page."published"->>'lead', '') <> ''
  AND options."cartReassurance" = '';
