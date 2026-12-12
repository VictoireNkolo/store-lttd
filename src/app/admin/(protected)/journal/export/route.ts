import { audit } from "@/composition-root";
import { parseAuditFilters, toAuditRequest } from "@/modules/audit/adapters/in/audit-filters";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { readRequestContext } from "@/shared/http/request-context";

// CSV export of the filtered journal (BO-10 §3). Same permission as the screen; the export is journaled too.
export async function GET(request: Request): Promise<Response> {
  const actor = await requireAdminPermission("auditLog", "read");
  const url = new URL(request.url);
  const filters = parseAuditFilters(Object.fromEntries(url.searchParams));
  const csv = await audit.exportCsv.execute(toAuditRequest(filters));

  const { ip, userAgent } = await readRequestContext();
  await audit.log.record({
    userId: actor.userId,
    action: "audit.exported",
    module: "auditLog",
    after: { filters: toAuditRequest(filters) },
    ip: ip ?? undefined,
    userAgent: userAgent ?? undefined,
  });

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="journal-ltdd-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
