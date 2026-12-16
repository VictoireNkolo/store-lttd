// Read side of the activity log (docs/back-office/10 §3). Nothing here, or anywhere in the module,
// updates or deletes an entry: the log is append-only (BO-10.5).
export type AuditRecord = {
  id: string;
  createdAt: Date;
  userId: string | null;
  action: string;
  module: string;
  entityType: string | null;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string | null;
};

// Columns the journal can be sorted by (BO-03.2): a white list, so an address cannot ask for another column.
export const AUDIT_SORT_FIELDS = ["date", "module", "action"] as const;
export type AuditSortField = (typeof AUDIT_SORT_FIELDS)[number];
export type AuditSort = { field: AuditSortField; direction: "asc" | "desc" };

export type AuditQuery = {
  // Entries of these users, or only the entries without a user (scheduled tasks, customers).
  userIds?: string[];
  systemOnly?: boolean;
  module?: string;
  action?: string;
  // Half-open period [from, until).
  from?: Date;
  until?: Date;
  // Free text over action, module, element, address, plus the entries of `searchUserIds`.
  search?: string;
  searchUserIds?: string[];
  // Without a sort: the most recent first.
  sort?: AuditSort;
  offset: number;
  limit: number;
};

export type AuditQueryResult = { total: number; records: AuditRecord[] };

export type AuditFilterOptions = { modules: string[]; actions: string[] };

export interface AuditQueries {
  search(query: AuditQuery): Promise<AuditQueryResult>;
  filterOptions(): Promise<AuditFilterOptions>;
}
