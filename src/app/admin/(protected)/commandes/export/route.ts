import { audit, orders } from "@/composition-root";
import { parseOrderFilters } from "@/modules/orders/adapters/in/order-filters";
import { ordersToCsv } from "@/modules/orders/application/order-csv";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { readRequestContext } from "@/shared/http/request-context";
import { getMessages } from "@/shared/i18n/messages";

// CSV export of the filtered orders (BO-09.8). Same permission as the screen; the export is journaled.
export async function GET(request: Request): Promise<Response> {
  const actor = await requireAdminPermission("orders", "read");
  const { page: _page, ...filter } = parseOrderFilters(Object.fromEntries(new URL(request.url).searchParams));
  const rows = await orders.queries.exportRows(filter);
  const text = getMessages().commerce.admin.orders;

  const { ip, userAgent } = await readRequestContext();
  await audit.log.record({
    userId: actor.userId,
    action: "orders.exported",
    module: "orders",
    after: { status: filter.status, search: filter.search ?? null, count: rows.length },
    ip: ip ?? undefined,
    userAgent: userAgent ?? undefined,
  });

  return new Response(ordersToCsv(rows, { columns: text.csvColumns, status: text.status, modes: text.modes }), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="commandes-ltdd-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
