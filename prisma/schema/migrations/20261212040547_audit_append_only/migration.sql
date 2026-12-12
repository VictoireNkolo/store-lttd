-- The activity log is append-only (docs/back-office/10 §3, BO-10.5): rows can never be modified.
-- Deletion stays possible for the scheduled 12-month purge (lot 14).
CREATE FUNCTION "audit_log_entry_reject_update"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'AuditLogEntry is append-only: rows cannot be updated';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "AuditLogEntry_append_only"
BEFORE UPDATE ON "AuditLogEntry"
FOR EACH ROW EXECUTE FUNCTION "audit_log_entry_reject_update"();
