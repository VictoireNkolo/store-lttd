import type { AuditLogEntry, Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { AuditFilterOptions, AuditQueries, AuditQuery, AuditQueryResult, AuditRecord } from "../../ports/audit-queries";

// Prisma passes `contains` to LIKE as is: % and _ typed by the administrator must stay plain characters.
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function toWhere(query: AuditQuery): Prisma.AuditLogEntryWhereInput {
  const and: Prisma.AuditLogEntryWhereInput[] = [];
  if (query.systemOnly) and.push({ userId: null });
  if (query.userIds) and.push({ userId: { in: query.userIds } });
  if (query.module) and.push({ module: query.module });
  if (query.action) and.push({ action: query.action });
  if (query.from || query.until) and.push({ createdAt: { gte: query.from, lt: query.until } });
  if (query.search) {
    const contains = { contains: escapeLike(query.search), mode: "insensitive" } as const;
    and.push({
      OR: [
        { action: contains },
        { module: contains },
        { entityType: contains },
        { entityId: contains },
        { ip: contains },
        ...(query.searchUserIds?.length ? [{ userId: { in: query.searchUserIds } }] : []),
      ],
    });
  }
  return { AND: and };
}

const SORT_COLUMN = { date: "createdAt", module: "module", action: "action" } as const;

function orderByOf(query: AuditQuery): Prisma.AuditLogEntryOrderByWithRelationInput[] {
  const sort = query.sort ?? { field: "date", direction: "desc" };
  // The second key keeps the pages stable and puts the latest of equal dates first.
  return [{ [SORT_COLUMN[sort.field]]: sort.direction }, { createdAt: "desc" }, { id: "desc" }];
}

function toDomain(row: AuditLogEntry): AuditRecord {
  return {
    id: row.id,
    createdAt: row.createdAt,
    userId: row.userId,
    action: row.action,
    module: row.module,
    entityType: row.entityType,
    entityId: row.entityId,
    before: (row.before as Record<string, unknown> | null) ?? null,
    after: (row.after as Record<string, unknown> | null) ?? null,
    ip: row.ip,
  };
}

// Read-only: this adapter has no write method, and a database trigger rejects any UPDATE (BO-10.5).
export class PrismaAuditQueries implements AuditQueries {
  constructor(private readonly client: TransactionClient) {}

  async search(query: AuditQuery): Promise<AuditQueryResult> {
    const where = toWhere(query);
    const [total, rows] = await Promise.all([
      this.client.auditLogEntry.count({ where }),
      this.client.auditLogEntry.findMany({ where, orderBy: orderByOf(query), skip: query.offset, take: query.limit }),
    ]);
    return { total, records: rows.map(toDomain) };
  }

  async filterOptions(): Promise<AuditFilterOptions> {
    const [modules, actions] = await Promise.all([
      this.client.auditLogEntry.findMany({ distinct: ["module"], select: { module: true }, orderBy: { module: "asc" } }),
      this.client.auditLogEntry.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } }),
    ]);
    return { modules: modules.map((row) => row.module), actions: actions.map((row) => row.action) };
  }
}
