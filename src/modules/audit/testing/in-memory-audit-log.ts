import { redactSensitive, type AuditEntry } from "../application/audit-entry";
import type { AuditLog } from "../ports/audit-log";

export class InMemoryAuditLog implements AuditLog {
  readonly entries: AuditEntry[] = [];

  async record(entry: AuditEntry): Promise<void> {
    this.entries.push({ ...entry, before: redactSensitive(entry.before), after: redactSensitive(entry.after) });
  }
}
