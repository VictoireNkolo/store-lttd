import { z } from "zod";
import { parseSort } from "@/shared/http/list-params";
import { AUDIT_SORT_FIELDS, type AuditSort } from "../../ports/audit-queries";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : undefined));

// Query string of the journal screen and of its CSV export (the same filters feed both).
export const auditFiltersSchema = z.object({
  q: optionalText(120),
  user: optionalText(64),
  module: optionalText(64),
  action: optionalText(120),
  from: optionalText(10),
  to: optionalText(10),
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
});

export type AuditFilters = z.infer<typeof auditFiltersSchema>;

export function parseAuditFilters(params: Record<string, string | string[] | undefined>): AuditFilters {
  const first = Object.fromEntries(Object.entries(params).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]));
  const parsed = auditFiltersSchema.safeParse(first);
  return parsed.success ? parsed.data : auditFiltersSchema.parse({});
}

export const DEFAULT_AUDIT_SORT: AuditSort = { field: "date", direction: "desc" };

// Sort of the journal from the address (the CSV export keeps the default order).
export function parseAuditSort(params: Record<string, string | string[] | undefined>): AuditSort {
  return parseSort(params, AUDIT_SORT_FIELDS, DEFAULT_AUDIT_SORT);
}

export function toAuditRequest(filters: AuditFilters) {
  return { search: filters.q, userId: filters.user, module: filters.module, action: filters.action, from: filters.from, to: filters.to };
}
