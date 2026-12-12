-- CreateEnum
CREATE TYPE "HomeSectionKey" AS ENUM ('hero', 'trust', 'audiences', 'categories', 'selection', 'sales', 'series', 'brands', 'ambassadors', 'story', 'social', 'partners');

-- CreateEnum
CREATE TYPE "AnnouncementColor" AS ENUM ('standard', 'red', 'yellow', 'green');

-- CreateEnum
CREATE TYPE "BannerPlacement" AS ENUM ('home', 'store', 'category', 'sales', 'menu');

-- CreateEnum
CREATE TYPE "MenuPlacement" AS ENUM ('main', 'footerShop', 'footerHelp', 'footerBrand', 'footerLegal');

-- CreateEnum
CREATE TYPE "MenuTargetKind" AS ENUM ('store', 'series', 'category', 'brand', 'page', 'campaign', 'url');

-- CreateEnum
CREATE TYPE "MenuVisibility" AS ENUM ('always', 'campaignActive', 'awardsPublished', 'partnersPublished', 'ambassadorsDisplayable');

-- DropIndex
DROP INDEX "Media_alt_trgm_idx";

-- DropIndex
DROP INDEX "Media_originalName_trgm_idx";

-- CreateTable
CREATE TABLE "HomeSection" (
    "key" "HomeSectionKey" NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "subtitle" TEXT NOT NULL DEFAULT '',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,

    CONSTRAINT "HomeSection_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "HeroSlide" (
    "id" TEXT NOT NULL,
    "imageId" TEXT,
    "mobileImageId" TEXT,
    "title" TEXT NOT NULL DEFAULT '',
    "text" TEXT NOT NULL DEFAULT '',
    "buttonLabel" TEXT NOT NULL DEFAULT '',
    "link" TEXT NOT NULL DEFAULT '',
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "position" INTEGER NOT NULL DEFAULT 0,
    "status" "PublicationStatus" NOT NULL DEFAULT 'published',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,

    CONSTRAINT "HeroSlide_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnnouncementMessage" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "link" TEXT NOT NULL DEFAULT '',
    "color" "AnnouncementColor" NOT NULL DEFAULT 'standard',
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "position" INTEGER NOT NULL DEFAULT 0,
    "status" "PublicationStatus" NOT NULL DEFAULT 'published',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,

    CONSTRAINT "AnnouncementMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Banner" (
    "id" TEXT NOT NULL,
    "placement" "BannerPlacement" NOT NULL,
    "name" TEXT NOT NULL,
    "imageId" TEXT,
    "mobileImageId" TEXT,
    "title" TEXT NOT NULL DEFAULT '',
    "text" TEXT NOT NULL DEFAULT '',
    "buttonLabel" TEXT NOT NULL DEFAULT '',
    "link" TEXT NOT NULL DEFAULT '',
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "position" INTEGER NOT NULL DEFAULT 0,
    "status" "PublicationStatus" NOT NULL DEFAULT 'published',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,

    CONSTRAINT "Banner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrustItem" (
    "id" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "text" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL DEFAULT 0,
    "status" "PublicationStatus" NOT NULL DEFAULT 'published',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,

    CONSTRAINT "TrustItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HomeSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,

    CONSTRAINT "HomeSetting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "MenuEntry" (
    "id" TEXT NOT NULL,
    "placement" "MenuPlacement" NOT NULL,
    "label" TEXT NOT NULL,
    "targetKind" "MenuTargetKind" NOT NULL,
    "targetValue" TEXT NOT NULL DEFAULT '',
    "visibility" "MenuVisibility" NOT NULL DEFAULT 'always',
    "parentId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "status" "PublicationStatus" NOT NULL DEFAULT 'published',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,

    CONSTRAINT "MenuEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FooterConfig" (
    "id" TEXT NOT NULL DEFAULT 'footer',
    "presentation" TEXT NOT NULL DEFAULT '',
    "copyright" TEXT NOT NULL DEFAULT '',
    "showAdminAccess" BOOLEAN NOT NULL DEFAULT true,
    "showSocialInMobile" BOOLEAN NOT NULL DEFAULT true,
    "creditText" TEXT NOT NULL DEFAULT '',
    "creditUrl" TEXT NOT NULL DEFAULT '',
    "creditNewTab" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,

    CONSTRAINT "FooterConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HeroSlide_status_position_idx" ON "HeroSlide"("status", "position");

-- CreateIndex
CREATE INDEX "AnnouncementMessage_status_position_idx" ON "AnnouncementMessage"("status", "position");

-- CreateIndex
CREATE INDEX "Banner_placement_status_position_idx" ON "Banner"("placement", "status", "position");

-- CreateIndex
CREATE INDEX "TrustItem_status_position_idx" ON "TrustItem"("status", "position");

-- CreateIndex
CREATE INDEX "MenuEntry_placement_status_position_idx" ON "MenuEntry"("placement", "status", "position");

-- AddForeignKey
ALTER TABLE "MenuEntry" ADD CONSTRAINT "MenuEntry_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "MenuEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
