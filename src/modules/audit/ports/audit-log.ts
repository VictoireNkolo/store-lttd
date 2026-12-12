import type { AuditEntry } from "../application/audit-entry";

export type { AuditEntry };

export type AuditCountFilter = {
  action: string;
  ip?: string;
  since: Date;
};

// Public port of the audit module: every module records its admin actions through it.
export interface AuditLog {
  record(entry: AuditEntry): Promise<void>;
  count(filter: AuditCountFilter): Promise<number>;
}
