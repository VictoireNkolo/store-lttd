-- CreateIndex
CREATE INDEX "AuditLogEntry_action_ip_createdAt_idx" ON "AuditLogEntry"("action", "ip", "createdAt");
