-- Media: tracking of the media that were used and are not any more (lot 14, scheduled purge of the detached media).
ALTER TABLE "Media" ADD COLUMN "lastSeenUsedAt" TIMESTAMP(3), ADD COLUMN "orphanedSince" TIMESTAMP(3);
