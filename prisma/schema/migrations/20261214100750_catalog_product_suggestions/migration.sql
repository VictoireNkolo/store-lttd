-- CreateTable
CREATE TABLE "ProductSuggestion" (
    "productId" TEXT NOT NULL,
    "suggestedProductId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "ProductSuggestion_pkey" PRIMARY KEY ("productId","suggestedProductId")
);

-- CreateIndex
CREATE INDEX "ProductSuggestion_suggestedProductId_idx" ON "ProductSuggestion"("suggestedProductId");

-- AddForeignKey
ALTER TABLE "ProductSuggestion" ADD CONSTRAINT "ProductSuggestion_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductSuggestion" ADD CONSTRAINT "ProductSuggestion_suggestedProductId_fkey" FOREIGN KEY ("suggestedProductId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A product never suggests itself (decision of 12 Dec 2026).
ALTER TABLE "ProductSuggestion" ADD CONSTRAINT "ProductSuggestion_not_self" CHECK ("productId" <> "suggestedProductId");
