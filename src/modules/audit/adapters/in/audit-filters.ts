import { z } from "zod";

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

export function toAuditRequest(filters: AuditFilters) {
  return { search: filters.q, userId: filters.user, module: filters.module, action: filters.action, from: filters.from, to: filters.to };
}
