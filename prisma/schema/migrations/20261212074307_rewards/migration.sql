-- CreateEnum
CREATE TYPE "AwardLaureate" AS ENUM ('brand', 'founder', 'ambassador', 'collection');

-- CreateTable
CREATE TABLE "AwardCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "PublicationStatus" NOT NULL DEFAULT 'published',
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AwardCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Award" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "event" TEXT NOT NULL DEFAULT '',
    "organizer" TEXT NOT NULL DEFAULT '',
    "categoryId" TEXT,
    "year" INTEGER NOT NULL,
    "month" INTEGER,
    "location" TEXT NOT NULL DEFAULT '',
    "laureate" "AwardLaureate" NOT NULL DEFAULT 'brand',
    "presentation" JSONB NOT NULL DEFAULT '{"type":"doc","content":[]}',
    "photoId" TEXT,
    "trophyPhotoId" TEXT,
    "certificateId" TEXT,
    "ceremonyPhotoIds" TEXT[],
    "externalLink" TEXT,
    "productIds" TEXT[],
    "showOnHome" BOOLEAN NOT NULL DEFAULT false,
    "status" "PublicationStatus" NOT NULL DEFAULT 'draft',
    "position" INTEGER NOT NULL DEFAULT 0,
    "seoTitle" TEXT NOT NULL DEFAULT '',
    "seoDescription" TEXT NOT NULL DEFAULT '',
    "seoImageId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Award_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Award_slug_key" ON "Award"("slug");

-- CreateIndex
CREATE INDEX "Award_status_year_idx" ON "Award"("status", "year");

-- CreateIndex
CREATE INDEX "Award_categoryId_idx" ON "Award"("categoryId");

-- AddForeignKey
ALTER TABLE "Award" ADD CONSTRAINT "Award_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "AwardCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
