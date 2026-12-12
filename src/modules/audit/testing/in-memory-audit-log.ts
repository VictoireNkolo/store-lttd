import { redactSensitive, type AuditEntry } from "../application/audit-entry";
import type { AuditCountFilter, AuditLog } from "../ports/audit-log";

type RecordedEntry = AuditEntry & { createdAt: Date };

export class InMemoryAuditLog implements AuditLog {
  readonly entries: RecordedEntry[] = [];

  constructor(private readonly now: () => Date = () => new Date(0)) {}

  async record(entry: AuditEntry): Promise<void> {
    this.entries.push({
      ...entry,
      before: redactSensitive(entry.before),
      after: redactSensitive(entry.after),
      createdAt: this.now(),
    });
  }

  async count(filter: AuditCountFilter): Promise<number> {
    return this.entries.filter(
      (entry) =>
        entry.action === filter.action &&
        (filter.ip === undefined || entry.ip === filter.ip) &&
        entry.createdAt >= filter.since,
    ).length;
  }

  actions(): string[] {
    return this.entries.map((entry) => entry.action);
  }
}
