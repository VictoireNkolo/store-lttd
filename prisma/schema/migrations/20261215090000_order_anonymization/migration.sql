-- Orders: personal data erased after the retention period (decision D12); amounts and lines are kept for the statistics.
ALTER TABLE "Order" ADD COLUMN "anonymizedAt" TIMESTAMP(3);
CREATE INDEX "Order_anonymizedAt_createdAt_idx" ON "Order"("anonymizedAt", "createdAt");
