import type { AuditEntry } from "../application/audit-entry";

export type { AuditEntry };

// Public port of the audit module: every module records its admin actions through it.
export interface AuditLog {
  record(entry: AuditEntry): Promise<void>;
}
