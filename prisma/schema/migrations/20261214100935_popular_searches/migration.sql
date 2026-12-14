-- CreateTable
CREATE TABLE "PopularSearch" (
    "id" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "termKey" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,

    CONSTRAINT "PopularSearch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PopularSearch_termKey_key" ON "PopularSearch"("termKey");

-- CreateIndex
CREATE INDEX "PopularSearch_position_idx" ON "PopularSearch"("position");
