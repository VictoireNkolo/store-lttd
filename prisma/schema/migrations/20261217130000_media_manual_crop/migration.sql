-- Manual rectangle crop of the media (decision of 17 Dec 2026).
-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "cropHeight" INTEGER,
ADD COLUMN     "cropLeft" INTEGER,
ADD COLUMN     "cropTop" INTEGER,
ADD COLUMN     "cropWidth" INTEGER;


-- All four or none, inside the picture (ten-thousandths of the original).
ALTER TABLE "Media" ADD CONSTRAINT "Media_crop_check" CHECK (
  ("cropLeft" IS NULL AND "cropTop" IS NULL AND "cropWidth" IS NULL AND "cropHeight" IS NULL)
  OR ("cropLeft" >= 0 AND "cropTop" >= 0 AND "cropWidth" >= 1 AND "cropHeight" >= 1 AND "cropLeft" + "cropWidth" <= 10000 AND "cropTop" + "cropHeight" <= 10000)
);
