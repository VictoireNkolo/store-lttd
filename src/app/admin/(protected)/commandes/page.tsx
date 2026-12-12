import { Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { orders } from "@/composition-root";
import { ALL_STATUSES, parseOrderFilters } from "@/modules/orders/adapters/in/order-filters";
import { ORDER_DATE_TIME, ORDER_STATUS_TONES, relativeTime } from "@/modules/orders/adapters/ui/order-format";
import { ORDER_STATUSES } from "@/modules/orders/application/order";
import { formatCameroonPhone } from "@/modules/orders/application/phone";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { buttonClasses } from "@/shared/ui/button";
import { Pagination } from "@/shared/ui/pagination";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { StatusBadge } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().commerce.admin.orders.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// /admin/commandes (docs/back-office/09 §1): list, filters in the URL, search by reference or phone, CSV export.
export default async function OrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("orders", "read");
  const params = await searchParams;
  const messages = getMessages();
  const text = messages.commerce.admin.orders;
  const filter = parseOrderFilters(params);
  const list = await orders.queries.list(filter);
  const canManage = can(actor.permissions, "orders", "manage");
  const now = new Date();

  const query = (page: number) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (typeof value === "string" && key !== "page" && value !== "") search.set(key, value);
    if (page > 1) search.set("page", String(page));
    return `/admin/commandes${search.size > 0 ? `?${search}` : ""}`;
  };
  const exportQuery = new URLSearchParams(Object.entries(params).flatMap(([key, value]) => (typeof value === "string" && key !== "page" ? [[key, value]] : [])));
  const value = (key: string) => (typeof params[key] === "string" ? String(params[key]) : "");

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
        <TextField label={messages.admin.common.search} name="q" type="search" defaultValue={filter.search} placeholder={text.filters.searchPlaceholder} className="xl:col-span-2" />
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
          <Link href="/admin/commandes" className={buttonClasses("ghost")}>
            {messages.admin.common.clearFilters}
          </Link>
        </div>
      </form>

      <p className="text-small text-muted" aria-live="polite">
        {messages.admin.common.results.replace("{count}", String(list.total))}
      </p>

      {list.items.length === 0 ? (
        <div className="rounded-m border border-border bg-surface p-6 text-center">
          <p className="font-heading font-bold">{messages.admin.common.emptyTitle}</p>
          <p className="text-small text-muted">{messages.admin.common.emptyText}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3" aria-label={text.title}>
          {list.items.map((item) => (
            <li key={item.id} className="grid gap-2 rounded-m border border-border bg-surface p-4 md:grid-cols-12 md:items-center">
              <div className="min-w-0 md:col-span-3">
                <Link href={`/admin/commandes/${item.id}`} className="font-heading font-bold hover:underline">
                  {item.reference}
                </Link>
                <p className="text-caption text-muted">
                  {ORDER_DATE_TIME.format(item.createdAt)} · {relativeTime(item.createdAt, now)}
                </p>
              </div>
              <div className="min-w-0 md:col-span-3">
                <p className="truncate text-small font-semibold">{item.customerName}</p>
                <p className="text-caption tabular-nums text-muted">{formatCameroonPhone(item.customerPhone)}</p>
              </div>
              <p className="text-small md:col-span-2">
                {text.itemCount.replace("{count}", String(item.itemCount))} · {text.modes[item.fulfillment]}
              </p>
              <p className="whitespace-nowrap font-heading font-black tabular-nums md:col-span-2">{formatPrice(fcfa(item.total))}</p>
              <div className="md:col-span-2 md:text-right">
                <StatusBadge tone={ORDER_STATUS_TONES[item.status]}>{text.status[item.status]}</StatusBadge>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pagination page={list.page} pageCount={list.pageCount} hrefFor={query} labels={messages.admin.common} />
    </section>
  );
}
