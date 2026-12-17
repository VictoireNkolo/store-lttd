-- A consent is valid until it is withdrawn (decision of 17 Dec 2026): no end date any more.
ALTER TABLE "Ambassador" DROP COLUMN "consentEndDate";
