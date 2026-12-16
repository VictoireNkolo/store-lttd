import { Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { orders } from "@/composition-root";
import { ALL_STATUSES, parseOrderFilters } from "@/modules/orders/adapters/in/order-filters";
import type { OrderSortField } from "@/modules/orders/ports/order-queries";
import { ORDER_DATE_TIME, ORDER_STATUS_TONES, relativeTime } from "@/modules/orders/adapters/ui/order-format";
import { ORDER_STATUSES } from "@/modules/orders/application/order";
import { formatCameroonPhone } from "@/modules/orders/application/phone";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { listHref, nextSort, single } from "@/shared/http/list-params";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { buttonClasses } from "@/shared/ui/button";
import { FilterChips, filterChip, type FilterChip } from "@/shared/ui/filter-chips";
import { ListSearch } from "@/shared/ui/list-search";
import { Pagination } from "@/shared/ui/pagination";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { SortHeader } from "@/shared/ui/sort-header";
import { TableFrame } from "@/shared/ui/table-frame";
import { StatusBadge } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";

const PATH = "/admin/commandes";
const FILTER_PARAMS = ["q", "etat", "mode", "du", "au", "min", "max"] as const;

export const metadata: Metadata = { title: getMessages().commerce.admin.orders.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// /admin/commandes (docs/back-office/09 §1): list, filters in the URL, search by reference or phone, CSV export.
export default async function OrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("orders", "read");
  const params = await searchParams;
  const messages = getMessages();
  const text = messages.commerce.admin.orders;
  const filter = parseOrderFilters(params);
  const sort = filter.sort ?? { field: "date", direction: "desc" };
  const list = await orders.queries.list(filter);
  const canManage = can(actor.permissions, "orders", "manage");
  const now = new Date();

  const href = (changes: Record<string, string | undefined>) => listHref(PATH, params, changes);
  const sortHref = (field: OrderSortField) => {
    const next = nextSort(sort, field);
    return href({ tri: next.field, sens: next.direction });
  };
  const direction = (field: OrderSortField) => (sort.field === field ? sort.direction : null);
  const exportQuery = new URLSearchParams(Object.entries(params).flatMap(([key, value]) => (typeof value === "string" && key !== "page" && key !== "tri" && key !== "sens" ? [[key, value]] : [])));
  const value = (key: string) => (typeof params[key] === "string" ? String(params[key]) : "");
  const chip = (key: string, label: string, shown: string | undefined): FilterChip | null => (shown ? filterChip(key, label, shown, href({ [key]: undefined })) : null);
  const statusLabel = single(params.etat) ? (filter.status === null ? text.filters.all : filter.status === "submitted" ? text.filters.toConfirm : text.status[filter.status]) : undefined;
  const chips = [
    chip("q", messages.admin.common.search, filter.search),
    chip("etat", text.filters.status, statusLabel),
    chip("mode", text.filters.mode, filter.mode ? text.modes[filter.mode] : undefined),
    chip("du", text.filters.from, single(params.du)),
    chip("au", text.filters.to, single(params.au)),
    chip("min", text.filters.minTotal, filter.minTotal !== undefined ? String(filter.minTotal) : undefined),
    chip("max", text.filters.maxTotal, filter.maxTotal !== undefined ? String(filter.maxTotal) : undefined),
  ].filter((candidate): candidate is FilterChip => candidate !== null);
  const headerClass = "px-3 py-2 text-left font-heading text-caption font-bold uppercase tracking-widest text-muted";

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="max-w-prose">
          <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
          <p className="mt-2 text-small text-muted">{text.intro}</p>
        </div>
        <a href={`/admin/commandes/export${exportQuery.size > 0 ? `?${exportQuery}` : ""}`} className={buttonClasses("outline")}>
          <Download size={20} strokeWidth={2} aria-hidden="true" />
          {text.export}
        </a>
      </header>
      {canManage ? null : <ReadOnlyBanner>{messages.admin.common.readOnly}</ReadOnlyBanner>}

      <form method="get" role="search" className="grid gap-3 rounded-m border border-border bg-surface p-4 md:grid-cols-2 xl:grid-cols-4 xl:items-end">
        {single(params.tri) ? (
          <>
            <input type="hidden" name="tri" value={sort.field} />
            <input type="hidden" name="sens" value={sort.direction} />
          </>
        ) : null}
        <ListSearch label={messages.admin.common.search} placeholder={text.filters.searchPlaceholder} className="xl:col-span-2" />
        <SelectField
          label={text.filters.status}
          name="etat"
          defaultValue={filter.status ?? ALL_STATUSES}
          options={[
            { value: "submitted", label: text.filters.toConfirm },
            ...ORDER_STATUSES.filter((status) => status !== "submitted").map((status) => ({ value: status, label: text.status[status] })),
            { value: ALL_STATUSES, label: text.filters.all },
          ]}
        />
        <SelectField
          label={text.filters.mode}
          name="mode"
          defaultValue={filter.mode ?? ""}
          placeholder={messages.admin.common.all}
          options={[
            { value: "delivery", label: text.modes.delivery },
            { value: "pickup", label: text.modes.pickup },
          ]}
        />
        <TextField label={text.filters.from} name="du" type="date" defaultValue={value("du")} />
        <TextField label={text.filters.to} name="au" type="date" defaultValue={value("au")} />
        <TextField label={text.filters.minTotal} name="min" type="number" min={0} inputMode="numeric" defaultValue={value("min")} />
        <TextField label={text.filters.maxTotal} name="max" type="number" min={0} inputMode="numeric" defaultValue={value("max")} />
        <div className="flex gap-2 xl:col-span-4 xl:justify-end">
          <button type="submit" className={buttonClasses("outline")}>
            {messages.admin.common.filter}
          </button>
        </div>
      </form>

      <FilterChips chips={chips} clearHref={href(Object.fromEntries(FILTER_PARAMS.map((key) => [key, undefined])))} />

      <p className="text-small text-muted" aria-live="polite">
        {messages.admin.common.results.replace("{count}", String(list.total))}
      </p>

      {list.items.length === 0 ? (
        <div className="rounded-m border border-border bg-surface p-6 text-center">
          <p className="font-heading font-bold">{messages.admin.common.emptyTitle}</p>
          <p className="text-small text-muted">{messages.admin.common.emptyText}</p>
        </div>
      ) : (
        <TableFrame label={text.title}>
          <table className="w-full min-w-max text-small" aria-label={text.title}>
            <thead className="border-b border-border">
              <tr>
                <SortHeader label={text.columns.reference} href={sortHref("reference")} direction={direction("reference")} />
                <SortHeader label={text.columns.date} href={sortHref("date")} direction={direction("date")} className="hidden md:table-cell" />
                <SortHeader label={text.columns.customer} href={sortHref("customer")} direction={direction("customer")} />
                <th scope="col" className={`${headerClass} hidden lg:table-cell`}>
                  {text.columns.mode}
                </th>
                <SortHeader label={text.columns.total} href={sortHref("total")} direction={direction("total")} />
                <SortHeader label={text.columns.status} href={sortHref("status")} direction={direction("status")} />
              </tr>
            </thead>
            <tbody>
              {list.items.map((item) => (
                <tr key={item.id} className="border-b border-border align-top last:border-b-0">
                  <td className="p-3">
                    <Link href={`/admin/commandes/${item.id}`} className="font-heading font-bold hover:underline">
                      {item.reference}
                    </Link>
                    <p className="text-caption text-muted md:hidden">{relativeTime(item.createdAt, now)}</p>
                  </td>
                  <td className="hidden whitespace-nowrap p-3 text-caption text-muted md:table-cell">
                    {ORDER_DATE_TIME.format(item.createdAt)}
                    <span className="block">{relativeTime(item.createdAt, now)}</span>
                  </td>
                  <td className="min-w-40 max-w-xs p-3">
                    <p className="truncate font-semibold">{item.customerName}</p>
                    <p className="text-caption tabular-nums text-muted">{formatCameroonPhone(item.customerPhone)}</p>
                  </td>
                  <td className="hidden whitespace-nowrap p-3 lg:table-cell">
                    {text.itemCount.replace("{count}", String(item.itemCount))} · {text.modes[item.fulfillment]}
                  </td>
                  <td className="whitespace-nowrap p-3 font-heading font-black tabular-nums">{formatPrice(fcfa(item.total))}</td>
                  <td className="p-3">
                    <StatusBadge tone={ORDER_STATUS_TONES[item.status]}>{text.status[item.status]}</StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableFrame>
      )}

      <Pagination page={list.page} pageCount={list.pageCount} hrefFor={(page) => href({ page: String(page) })} labels={messages.admin.common} />
    </section>
  );
}
