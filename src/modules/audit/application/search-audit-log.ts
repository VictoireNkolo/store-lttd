import type { AuditActor, AuditActorDirectory } from "../ports/audit-actor-directory";
import type { AuditQueries, AuditQuery, AuditRecord, AuditSort } from "../ports/audit-queries";
import { businessPeriod } from "./audit-period";

export const AUDIT_PAGE_SIZE = 50;
export const AUDIT_EXPORT_MAX_ROWS = 10_000;

// The "system" value of the user filter: scheduled tasks and customers have no user.
export const SYSTEM_ACTOR = "system";

export type AuditRequest = {
  sort?: AuditSort;
  userId?: string;
  module?: string;
  action?: string;
  // Days as YYYY-MM-DD in the business time zone.
  from?: string;
  to?: string;
  search?: string;
};

export type AuditChange = { field: string; before: string; after: string };

export type AuditRow = {
  id: string;
  createdAt: Date;
  actor: { name: string; email: string } | null;
  action: string;
  module: string;
  entityType: string | null;
  entityId: string | null;
  ip: string | null;
  changes: AuditChange[];
};

export type AuditPage = {
  rows: AuditRow[];
  total: number;
  page: number;
  pageCount: number;
  options: { modules: string[]; actions: string[]; actors: AuditActor[] };
};

type Dependencies = { queries: AuditQueries; directory: AuditActorDirectory };

function toQuery(request: AuditRequest, actors: AuditActor[]): Omit<AuditQuery, "offset" | "limit"> {
  const search = request.search?.trim();
  const needle = search?.toLowerCase();
  return {
    ...(request.userId === SYSTEM_ACTOR ? { systemOnly: true } : request.userId ? { userIds: [request.userId] } : {}),
    module: request.module || undefined,
    action: request.action || undefined,
    ...businessPeriod(request.from, request.to),
    search: search || undefined,
    sort: request.sort,
    searchUserIds: needle
      ? actors.filter((actor) => `${actor.name} ${actor.email}`.toLowerCase().includes(needle)).map((actor) => actor.id)
      : undefined,
  };
}

function display(value: unknown): string {
  if (value === undefined || value === null) return "";
  return typeof value === "string" ? value : JSON.stringify(value);
}

// The fields that differ, for the "before / after" comparison (BO-10.4).
export function diffRecord(before: Record<string, unknown> | null, after: Record<string, unknown> | null): AuditChange[] {
  const fields = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  return fields
    .map((field) => ({ field, before: display(before?.[field]), after: display(after?.[field]) }))
    .filter((change) => change.before !== change.after);
}

function toRow(record: AuditRecord, actors: Map<string, AuditActor>): AuditRow {
  const actor = record.userId ? actors.get(record.userId) : undefined;
  return {
    id: record.id,
    createdAt: record.createdAt,
    actor: actor ? { name: actor.name, email: actor.email } : null,
    action: record.action,
    module: record.module,
    entityType: record.entityType,
    entityId: record.entityId,
    ip: record.ip,
    changes: diffRecord(record.before, record.after),
  };
}

export class SearchAuditLog {
  constructor(private readonly deps: Dependencies) {}

  async execute(request: AuditRequest & { page: number }): Promise<AuditPage> {
    const actors = await this.deps.directory.list();
    const page = Math.max(1, Math.floor(request.page) || 1);
    const [result, options] = await Promise.all([
      this.deps.queries.search({ ...toQuery(request, actors), offset: (page - 1) * AUDIT_PAGE_SIZE, limit: AUDIT_PAGE_SIZE }),
      this.deps.queries.filterOptions(),
    ]);

    const byId = new Map(actors.map((actor) => [actor.id, actor]));
    return {
      rows: result.records.map((record) => toRow(record, byId)),
      total: result.total,
      page,
      pageCount: Math.max(1, Math.ceil(result.total / AUDIT_PAGE_SIZE)),
      options: { ...options, actors },
    };
  }
}

const DEFAULT_LABELS = ["date", "user", "email", "module", "action", "element type", "element", "ip", "before", "after"];

type ExportDependencies = Dependencies & { maxRows?: number; labels?: string[] };

export class ExportAuditLog {
  constructor(private readonly deps: ExportDependencies) {}

  // CSV text with a byte order mark, so that spreadsheets read the accents.
  async execute(request: AuditRequest): Promise<string> {
    const actors = await this.deps.directory.list();
    const byId = new Map(actors.map((actor) => [actor.id, actor]));
    const { records } = await this.deps.queries.search({
      ...toQuery(request, actors),
      offset: 0,
      limit: this.deps.maxRows ?? AUDIT_EXPORT_MAX_ROWS,
    });

    const lines = [this.deps.labels ?? DEFAULT_LABELS, ...records.map((record) => toCells(record, byId))];
    return `﻿${lines.map((cells) => cells.map(csvCell).join(",")).join("\r\n")}\r\n`;
  }
}

function toCells(record: AuditRecord, actors: Map<string, AuditActor>): string[] {
  const actor = record.userId ? actors.get(record.userId) : undefined;
  return [
    record.createdAt.toISOString(),
    actor?.name ?? "",
    actor?.email ?? "",
    record.module,
    record.action,
    record.entityType ?? "",
    record.entityId ?? "",
    record.ip ?? "",
    record.before ? JSON.stringify(record.before) : "",
    record.after ? JSON.stringify(record.after) : "",
  ];
}

// Values that start like a formula are prefixed, so a spreadsheet never runs them (CSV injection).
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
