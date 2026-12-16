import { sortItems } from "@/shared/kernel/sorting";
import type { AuditActor, AuditActorDirectory } from "../ports/audit-actor-directory";
import type { AuditFilterOptions, AuditQueries, AuditQuery, AuditQueryResult, AuditRecord } from "../ports/audit-queries";

export class InMemoryAuditQueries implements AuditQueries {
  readonly records: AuditRecord[] = [];

  add(record: Partial<AuditRecord> & { action: string; module: string; createdAt: Date }): AuditRecord {
    const full: AuditRecord = {
      id: `entry-${this.records.length + 1}`,
      userId: null,
      entityType: null,
      entityId: null,
      before: null,
      after: null,
      ip: null,
      ...record,
    };
    this.records.push(full);
    return full;
  }

  async search(query: AuditQuery): Promise<AuditQueryResult> {
    const needle = query.search?.toLowerCase();
    const filtered = this.records
      .filter((record) => {
        if (query.systemOnly && record.userId !== null) return false;
        if (query.userIds && !(record.userId !== null && query.userIds.includes(record.userId))) return false;
        if (query.module && record.module !== query.module) return false;
        if (query.action && record.action !== query.action) return false;
        if (query.from && record.createdAt < query.from) return false;
        if (query.until && record.createdAt >= query.until) return false;
        if (needle) {
          const text = [record.action, record.module, record.entityType, record.entityId, record.ip].join(" ").toLowerCase();
          const byUser = record.userId !== null && (query.searchUserIds ?? []).includes(record.userId);
          if (!text.includes(needle) && !byUser) return false;
        }
        return true;
      });
    const newestFirst = [...filtered].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const matching = sortItems(newestFirst, query.sort ?? { field: "date", direction: "desc" }, {
      date: (record) => record.createdAt,
      module: (record) => record.module,
      action: (record) => record.action,
    });
    return { total: matching.length, records: matching.slice(query.offset, query.offset + query.limit) };
  }

  async filterOptions(): Promise<AuditFilterOptions> {
    return {
      modules: [...new Set(this.records.map((record) => record.module))].sort(),
      actions: [...new Set(this.records.map((record) => record.action))].sort(),
    };
  }
}

export class InMemoryAuditActorDirectory implements AuditActorDirectory {
  constructor(private readonly actors: AuditActor[] = []) {}

  async list(): Promise<AuditActor[]> {
    return this.actors;
  }
}
