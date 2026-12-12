import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { catalog } from "@/composition-root";
import type { ProductStatus } from "@/modules/catalog/application/product";
import { ProductStatusActions } from "@/modules/catalog/adapters/ui/product-status-actions";
import { StockGridEditor } from "@/modules/catalog/adapters/ui/stock-grid-editor";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa } from "@/shared/kernel/money";
import { buttonClasses } from "@/shared/ui/button";
import { Pagination } from "@/shared/ui/pagination";
import { Price } from "@/shared/ui/price";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { PUBLICATION_TONES, StatusBadge } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().admin.products.title };

const STATUSES: ProductStatus[] = ["draft", "published", "hidden", "archived"];
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function single(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("products", "read");
  const params = await searchParams;
  const messages = getMessages().admin;
  const text = messages.products;

  const filter = {
    search: single(params.q)?.slice(0, 100),
    status: STATUSES.find((status) => status === single(params.statut)),
    categoryId: single(params.categorie),
    seriesId: single(params.serie),
    lowStockOnly: single(params.stock) === "faible",
    page: Math.max(1, Number.parseInt(single(params.page) ?? "1", 10) || 1),
  };
  const [list, options] = await Promise.all([catalog.queries.listProducts(filter), catalog.queries.editorOptions()]);
  const grids = await catalog.queries.stockGrids(list.items.map((item) => item.id));

  const canManage = can(actor.permissions, "products", "manage");
  const canEditStock = can(actor.permissions, "stock", "manage");
  const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Douala" });

  const query = (page: number) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (typeof value === "string" && key !== "page" && value !== "") search.set(key, value);
    if (page > 1) search.set("page", String(page));
    return `/admin/produits${search.size > 0 ? `?${search}` : ""}`;
  };

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="max-w-prose">
          <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
          <p className="mt-2 text-small text-muted">{text.intro}</p>
        </div>
        {canManage ? (
          <Link href="/admin/produits/nouveau" className={buttonClasses("primary")}>
            <Plus size={20} strokeWidth={2} aria-hidden="true" />
            {text.add}
          </Link>
        ) : null}
      </header>

      {!canManage && !canEditStock ? <ReadOnlyBanner>{messages.common.readOnly}</ReadOnlyBanner> : null}

      <form method="get" role="search" className="grid gap-3 rounded-m border border-border bg-surface p-4 md:grid-cols-2 xl:grid-cols-5 xl:items-end">
        <TextField label={messages.common.search} name="q" type="search" defaultValue={filter.search} placeholder={messages.common.searchPlaceholder} className="xl:col-span-2" />
        <SelectField
          label={text.filters.status}
          name="statut"
          defaultValue={filter.status ?? ""}
          placeholder={messages.common.all}
          options={STATUSES.map((status) => ({ value: status, label: messages.status[status] }))}
        />
        <SelectField
          label={text.filters.category}
          name="categorie"
          defaultValue={filter.categoryId ?? ""}
          placeholder={messages.common.all}
          options={options.categoryTypes.flatMap((type) => type.categories.map((category) => ({ value: category.id, label: `${type.name} · ${category.name}` })))}
        />
        <SelectField
          label={text.filters.series}
          name="serie"
          defaultValue={filter.seriesId ?? ""}
          placeholder={messages.common.all}
          options={options.series.map((series) => ({ value: series.id, label: series.name }))}
        />
        <label className="inline-flex min-h-11 items-center gap-2 text-small">
          <input type="checkbox" name="stock" value="faible" defaultChecked={filter.lowStockOnly} className="size-5 accent-ltdd-jaune" />
          {text.filters.lowStock}
        </label>
        <div className="flex gap-2 xl:col-span-4 xl:justify-end">
          <button type="submit" className={buttonClasses("outline")}>
            {messages.common.filter}
          </button>
          <Link href="/admin/produits" className={buttonClasses("ghost")}>
            {messages.common.clearFilters}
          </Link>
        </div>
      </form>

      <p className="text-small text-muted" aria-live="polite">
        {messages.common.results.replace("{count}", String(list.total))}
      </p>

      {list.items.length === 0 ? (
        <div className="rounded-m border border-border bg-surface p-6 text-center">
          <p className="font-heading font-bold">{messages.common.emptyTitle}</p>
          <p className="text-small text-muted">{messages.common.emptyText}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.items.map((item) => {
            const grid = grids.get(item.id);
            return (
              <li key={item.id} className="rounded-m border border-border bg-surface">
                <div className="grid gap-3 p-4 md:grid-cols-12 md:items-center">
                  <div className="min-w-0 md:col-span-4">
                    <Link href={`/admin/produits/${item.id}`} className="font-semibold hover:underline">
                      {item.name}
                    </Link>
                    <p className="text-caption text-muted">
                      {item.ref}
                      {item.seriesName ? ` · ${item.seriesName}` : ""}
                    </p>
                    <p className="truncate text-caption text-muted">{item.categoryNames.join(", ")}</p>
                  </div>
                  <div className="md:col-span-2">
                    <span className="sr-only">{text.columns.price} : </span>
                    <Price amount={fcfa(item.basePrice)} />
                  </div>
                  <div className="text-small md:col-span-2">
                    <span className="sr-only">{text.columns.stock} : </span>
                    <span className="tabular-nums">{item.totalStock}</span>
                    {item.soldOutCount > 0 ? <span className="block text-caption text-danger-text">{text.soldOut.replace("{count}", String(item.soldOutCount))}</span> : null}
                    {item.lowStockCount > 0 ? <span className="block text-caption text-muted">{text.lowStock.replace("{count}", String(item.lowStockCount))}</span> : null}
                  </div>
                  <div className="flex flex-col gap-1 md:col-span-2">
                    <StatusBadge tone={PUBLICATION_TONES[item.status]}>{messages.status[item.status]}</StatusBadge>
                    <span className="text-caption text-muted">{date.format(item.updatedAt)}</span>
                  </div>
                  {canManage ? (
                    <div className="md:col-span-2">
                      <ProductStatusActions productId={item.id} status={item.status} primary={false} />
                    </div>
                  ) : null}
                </div>
                {grid ? (
                  <details className="border-t border-border px-4 py-3">
                    <summary className="flex min-h-11 cursor-pointer items-center text-small font-semibold">{text.stockGrid}</summary>
                    <div className="pt-3">
                      <StockGridEditor grid={grid} editable={canEditStock} />
                    </div>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <Pagination page={list.page} pageCount={list.pageCount} hrefFor={query} labels={messages.common} />
    </section>
  );
}
