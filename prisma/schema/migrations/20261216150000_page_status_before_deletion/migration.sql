-- Status a page had when it was deleted, restored with it (decision of 16 Dec 2026).
ALTER TABLE "Page" ADD COLUMN "statusBeforeDeletion" "PublicationStatus";
