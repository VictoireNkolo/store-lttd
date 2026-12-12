-- CreateTable
CREATE TABLE "Ambassador" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nickname" TEXT NOT NULL DEFAULT '',
    "profile" TEXT NOT NULL DEFAULT '',
    "portraitId" TEXT,
    "bio" TEXT NOT NULL DEFAULT '',
    "instagram" TEXT NOT NULL DEFAULT '',
    "tiktok" TEXT NOT NULL DEFAULT '',
    "otherLinks" TEXT[],
    "lookCaption" TEXT NOT NULL DEFAULT '',
    "galleryIds" TEXT[],
    "videos" JSONB NOT NULL DEFAULT '[]',
    "productIds" TEXT[],
    "campaigns" JSONB NOT NULL DEFAULT '[]',
    "consentDate" TIMESTAMP(3),
    "consentEndDate" TIMESTAMP(3),
    "consentDocumentId" TEXT,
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

    CONSTRAINT "Ambassador_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Ambassador_slug_key" ON "Ambassador"("slug");

-- CreateIndex
CREATE INDEX "Ambassador_status_position_idx" ON "Ambassador"("status", "position");
