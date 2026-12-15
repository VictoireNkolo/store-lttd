import { Plus, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { catalog } from "@/composition-root";
import type { ProductStatus } from "@/modules/catalog/application/product";
import { PRODUCT_SORT_FIELDS, type ProductSortField } from "@/modules/catalog/ports/catalog-admin-queries";
import { ProductBulkBar } from "@/modules/catalog/adapters/ui/product-bulk-bar";
import { ProductRowActions } from "@/modules/catalog/adapters/ui/product-row-actions";
import { ProductStatusActions } from "@/modules/catalog/adapters/ui/product-status-actions";
import { StockGridEditor } from "@/modules/catalog/adapters/ui/stock-grid-editor";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { listHref, nextSort, parseSort, single } from "@/shared/http/list-params";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa } from "@/shared/kernel/money";
import { buttonClasses } from "@/shared/ui/button";
import { FilterChips, type FilterChip } from "@/shared/ui/filter-chips";
import { ListSearch } from "@/shared/ui/list-search";
import { Pagination } from "@/shared/ui/pagination";
import { Price } from "@/shared/ui/price";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectAllCheckbox, SelectRowCheckbox, SelectionProvider } from "@/shared/ui/selection";
import { SelectField } from "@/shared/ui/select-field";
import { SortHeader } from "@/shared/ui/sort-header";
import { PUBLICATION_TONES, StatusBadge } from "@/shared/ui/status-badge";

export const metadata: Metadata = { title: getMessages().admin.products.title };

const PATH = "/admin/produits";
const STATUSES: ProductStatus[] = ["draft", "published", "hidden", "archived"];
const DEFAULT_SORT = { field: "updated", direction: "desc" } as const;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("products", "read");
  const params = await searchParams;
  const messages = getMessages().admin;
  const text = messages.products;
  const shell = getMessages().adminShell;

  const sort = parseSort<ProductSortField>(params, PRODUCT_SORT_FIELDS, DEFAULT_SORT);
  const filter = {
    search: single(params.q)?.slice(0, 100),
    status: STATUSES.find((status) => status === single(params.statut)),
    categoryId: single(params.categorie),
    seriesId: single(params.serie),
    lowStockOnly: single(params.stock) === "faible",
    sort,
    page: Math.max(1, Number.parseInt(single(params.page) ?? "1", 10) || 1),
  };
  const [list, options] = await Promise.all([catalog.queries.listProducts(filter), catalog.queries.editorOptions()]);
  const grids = await catalog.queries.stockGrids(list.items.map((item) => item.id));

  const canManage = can(actor.permissions, "products", "manage");
  const canEditStock = can(actor.permissions, "stock", "manage");
  const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Douala" });

  const href = (changes: Record<string, string | undefined>) => listHref(PATH, params, changes);
  const sortHref = (field: ProductSortField) => {
    const next = nextSort(sort, field);
    return href({ tri: next.field, sens: next.direction });
  };
  const direction = (field: ProductSortField) => (sort.field === field ? sort.direction : null);

  const categoryLabel = options.categoryTypes.flatMap((type) => type.categories.map((category) => ({ id: category.id, label: `${type.name} · ${category.name}` }))).find((category) => category.id === filter.categoryId)?.label;
  const chips: FilterChip[] = [
    filter.search ? { key: "q", label: shell.products.filterChips.search.replace("{value}", filter.search), href: href({ q: undefined }) } : null,
    filter.status ? { key: "statut", label: shell.products.filterChips.status.replace("{value}", messages.status[filter.status]), href: href({ statut: undefined }) } : null,
    filter.categoryId && categoryLabel ? { key: "categorie", label: shell.products.filterChips.category.replace("{value}", categoryLabel), href: href({ categorie: undefined }) } : null,
    filter.seriesId
      ? { key: "serie", label: shell.products.filterChips.series.replace("{value}", options.series.find((series) => series.id === filter.seriesId)?.name ?? ""), href: href({ serie: undefined }) }
      : null,
    filter.lowStockOnly ? { key: "stock", label: shell.products.filterChips.lowStock, href: href({ stock: undefined }) } : null,
  ].filter((chip): chip is FilterChip => chip !== null);

  const columns = text.columns;

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="max-w-prose">
          <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
          <p className="mt-2 text-small text-muted">{text.intro}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/corbeille" className={buttonClasses("outline")}>
            <Trash2 size={20} strokeWidth={2} aria-hidden="true" />
            {shell.products.actions.trash}
          </Link>
          {canManage ? (
            <Link href="/admin/produits/nouveau" className={buttonClasses("primary")}>
              <Plus size={20} strokeWidth={2} aria-hidden="true" />
              {text.add}
            </Link>
          ) : null}
        </div>
      </header>

      {!canManage && !canEditStock ? <ReadOnlyBanner>{messages.common.readOnly}</ReadOnlyBanner> : null}

      <form method="get" role="search" className="grid gap-3 rounded-m border border-border bg-surface p-4 md:grid-cols-2 xl:grid-cols-5 xl:items-end">
        {sort !== DEFAULT_SORT && single(params.tri) ? (
          <>
            <input type="hidden" name="tri" value={sort.field} />
            <input type="hidden" name="sens" value={sort.direction} />
          </>
        ) : null}
        <ListSearch label={messages.common.search} placeholder={messages.common.searchPlaceholder} className="xl:col-span-2" />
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
        </div>
      </form>

      <FilterChips chips={chips} clearHref={href({ q: undefined, statut: undefined, categorie: undefined, serie: undefined, stock: undefined })} />

      <p className="text-small text-muted" aria-live="polite">
        {messages.common.results.replace("{count}", String(list.total))}
      </p>

      {list.items.length === 0 ? (
        <div className="rounded-m border border-border bg-surface p-6 text-center">
          <p className="font-heading font-bold">{messages.common.emptyTitle}</p>
          <p className="text-small text-muted">{messages.common.emptyText}</p>
        </div>
      ) : (
        <SelectionProvider pageIds={list.items.map((item) => item.id)}>
          {/* `relative`: the hidden texts (sr-only) of the cells are absolutely positioned, and without a positioned ancestor
              they would escape the scrolling frame and widen the whole page. */}
          <div className="relative overflow-x-auto rounded-m border border-border bg-surface">
            <table className="w-full min-w-max text-small" aria-label={shell.list.tableLabel}>
              <thead className="border-b border-border">
                <tr>
                  <th scope="col" className="w-12 px-1">
                    {canManage ? <SelectAllCheckbox /> : <span className="sr-only">{columns.product}</span>}
                  </th>
                  <SortHeader label={columns.product} href={sortHref("name")} direction={direction("name")} />
                  <SortHeader label={columns.price} href={sortHref("price")} direction={direction("price")} className="hidden md:table-cell" />
                  <th scope="col" className="hidden px-3 py-2 text-left font-heading text-caption font-bold uppercase tracking-widest text-muted md:table-cell">
                    {columns.stock}
                  </th>
                  <SortHeader label={columns.status} href={sortHref("status")} direction={direction("status")} />
                  <SortHeader label={columns.updatedAt} href={sortHref("updated")} direction={direction("updated")} className="hidden lg:table-cell" />
                  <th scope="col" className="px-3 py-2 text-left font-heading text-caption font-bold uppercase tracking-widest text-muted">
                    <span className="sr-only">{messages.common.actions}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.items.flatMap((item) => {
                  const grid = grids.get(item.id);
                  return [
                    <tr key={item.id} className="border-b border-border align-top last:border-b-0">
                      <td className="px-1">{canManage ? <SelectRowCheckbox id={item.id} name={item.name} /> : null}</td>
                      <td className="min-w-48 max-w-xs p-3">
                        <Link id={`product-${item.id}`} href={`/admin/produits/${item.id}`} className="font-semibold hover:underline">
                          {item.name}
                        </Link>
                        <p className="text-caption text-muted">
                          {item.ref}
                          {item.seriesName ? ` · ${item.seriesName}` : ""}
                        </p>
                        <p className="truncate text-caption text-muted">{item.categoryNames.join(", ")}</p>
                      </td>
                      <td className="hidden p-3 md:table-cell">
                        <Price amount={fcfa(item.basePrice)} />
                      </td>
                      <td className="hidden p-3 md:table-cell">
                        <span className="tabular-nums">{item.totalStock}</span>
                        {item.soldOutCount > 0 ? <span className="block text-caption text-danger-text">{text.soldOut.replace("{count}", String(item.soldOutCount))}</span> : null}
                        {item.lowStockCount > 0 ? <span className="block text-caption text-muted">{text.lowStock.replace("{count}", String(item.lowStockCount))}</span> : null}
                      </td>
                      <td className="p-3">
                        <div className="flex flex-col items-start gap-2">
                          <StatusBadge tone={PUBLICATION_TONES[item.status]}>{messages.status[item.status]}</StatusBadge>
                          {canManage ? (
                            <div className="hidden xl:block">
                              <ProductStatusActions productId={item.id} status={item.status} primary={false} />
                            </div>
                          ) : null}
                        </div>
                      </td>
                      <td className="hidden whitespace-nowrap p-3 text-caption text-muted lg:table-cell">{date.format(item.updatedAt)}</td>
                      <td className="px-3 py-2">
                        <ProductRowActions productId={item.id} name={item.name} nameId={`product-${item.id}`} canManage={canManage} />
                      </td>
                    </tr>,
                    ...(grid
                      ? [
                          <tr key={`${item.id}-stock`} className="border-b border-border last:border-b-0">
                            <td colSpan={7} className="px-4 py-1">
                              <details>
                                <summary className="flex min-h-11 w-fit cursor-pointer items-center text-small font-semibold">
                                  {text.stockGrid}
                                  <span className="sr-only"> : {item.name}</span>
                                </summary>
                                <div className="pb-3">
                                  <StockGridEditor grid={grid} editable={canEditStock} />
                                </div>
                              </details>
                            </td>
                          </tr>,
                        ]
                      : []),
                  ];
                })}
              </tbody>
            </table>
          </div>
          {canManage ? <ProductBulkBar /> : null}
        </SelectionProvider>
      )}

      <Pagination page={list.page} pageCount={list.pageCount} hrefFor={(page) => href({ page: String(page) })} labels={messages.common} />
    </section>
  );
}
