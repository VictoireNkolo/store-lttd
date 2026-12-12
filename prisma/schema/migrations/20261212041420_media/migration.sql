-- CreateEnum
CREATE TYPE "MediaFolder" AS ENUM ('products', 'series', 'brand', 'partners', 'pages', 'other');

-- CreateTable
CREATE TABLE "Media" (
    "id" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "originalName" TEXT NOT NULL,
    "folder" "MediaFolder" NOT NULL DEFAULT 'other',
    "mime" TEXT NOT NULL,
    "sizeKb" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "alt" TEXT NOT NULL DEFAULT '',
    "focalX" INTEGER NOT NULL DEFAULT 50,
    "focalY" INTEGER NOT NULL DEFAULT 50,
    "formats" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,

    CONSTRAINT "Media_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Media_folder_createdAt_idx" ON "Media"("folder", "createdAt");

-- CreateIndex
CREATE INDEX "Media_createdAt_idx" ON "Media"("createdAt");

-- Search by name or alternative text (ILIKE '%…%') uses the trigram indexes.
CREATE INDEX "Media_originalName_trgm_idx" ON "Media" USING gin ("originalName" gin_trgm_ops);
CREATE INDEX "Media_alt_trgm_idx" ON "Media" USING gin ("alt" gin_trgm_ops);
