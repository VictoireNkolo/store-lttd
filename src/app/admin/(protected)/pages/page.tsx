import { Eye } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { pages } from "@/composition-root";
import { createPageAction, deletePageAction, duplicatePageAction } from "@/modules/content/adapters/in/next/page-actions";
import { PageBulkBar } from "@/modules/content/adapters/ui/page-bulk-bar";
import { PAGE_KINDS, PAGE_SORT_FIELDS, PAGE_STATUSES, filterAndSortPages, type PageSortField } from "@/modules/content/application/page-list";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { listHref, nextSort, parseSort, single } from "@/shared/http/list-params";
import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { ActionForm } from "@/shared/ui/action-form";
import { ItemPanel } from "@/shared/ui/admin-tabs";
import { buttonClasses } from "@/shared/ui/button";
import { FilterChips, filterChip, type FilterChip } from "@/shared/ui/filter-chips";
import { ListSearch } from "@/shared/ui/list-search";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectAllCheckbox, SelectRowCheckbox, SelectionProvider } from "@/shared/ui/selection";
import { SelectField } from "@/shared/ui/select-field";
import { SortHeader } from "@/shared/ui/sort-header";
import { TableFrame } from "@/shared/ui/table-frame";
import { PUBLICATION_TONES, StatusBadge } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().contentPages.admin.pages.title };

const PATH = "/admin/pages";
const DEFAULT_SORT = { field: "updated", direction: "desc" } as const;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Douala" });

export default async function PagesPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("pages", "read");
  const canManage = can(actor.permissions, "pages", "manage");
  const messages = getMessages();
  const text = messages.contentPages.admin.pages;
  const tools = messages.adminTools.pages;
  const common = messages.admin.common;
  const params = await searchParams;

  const sort = parseSort<PageSortField>(params, PAGE_SORT_FIELDS, DEFAULT_SORT);
  const query = {
    search: single(params.q)?.slice(0, 100),
    status: PAGE_STATUSES.find((status) => status === single(params.statut)),
    kind: PAGE_KINDS.find((kind) => kind === single(params.type)),
    sort,
  };
  const items = filterAndSortPages(await pages.queries.list(query.search), query);

  const href = (changes: Record<string, string | undefined>) => listHref(PATH, params, changes);
  const sortHref = (field: PageSortField) => {
    const next = nextSort(sort, field);
    return href({ tri: next.field, sens: next.direction });
  };
  const direction = (field: PageSortField) => (sort.field === field ? sort.direction : null);
  const chips = [
    query.search ? filterChip("q", common.search, query.search, href({ q: undefined })) : null,
    query.status ? filterChip("statut", tools.filters.status, messages.admin.status[query.status], href({ statut: undefined })) : null,
    query.kind ? filterChip("type", tools.filters.kind, text.kinds[query.kind], href({ type: undefined })) : null,
  ].filter((chip): chip is FilterChip => chip !== null);

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
        <p className="mt-2 text-small text-muted">{text.intro}</p>
      </header>
      {!canManage ? <ReadOnlyBanner>{common.readOnly}</ReadOnlyBanner> : null}

      <form method="get" role="search" className="grid gap-3 rounded-m border border-border bg-surface p-4 md:grid-cols-2 xl:grid-cols-4 xl:items-end">
        {single(params.tri) ? (
          <>
            <input type="hidden" name="tri" value={sort.field} />
            <input type="hidden" name="sens" value={sort.direction} />
          </>
        ) : null}
        <ListSearch label={common.search} placeholder={tools.searchPlaceholder} />
        <SelectField label={tools.filters.status} name="statut" defaultValue={query.status ?? ""} placeholder={common.all} options={PAGE_STATUSES.map((status) => ({ value: status, label: messages.admin.status[status] }))} />
        <SelectField label={tools.filters.kind} name="type" defaultValue={query.kind ?? ""} placeholder={common.all} options={PAGE_KINDS.map((kind) => ({ value: kind, label: text.kinds[kind] }))} />
        <div className="flex gap-2 xl:justify-end">
          <button type="submit" className={buttonClasses("outline")}>
            {common.filter}
          </button>
        </div>
      </form>

      {canManage ? (
        <ItemPanel summary={<span className="font-semibold">{text.add}</span>}>
          <ActionForm action={createPageAction} submitLabel={text.create} variant="primary">
            <TextField label={text.fields.title} name="title" required />
            <TextField label={text.fields.slug} name="slug" required hint={text.slugHint} />
          </ActionForm>
        </ItemPanel>
      ) : null}

      <FilterChips chips={chips} clearHref={href({ q: undefined, statut: undefined, type: undefined })} />
      <p className="text-small text-muted" aria-live="polite">
        {common.results.replace("{count}", String(items.length))}
      </p>

      {items.length === 0 ? (
        <p className="text-muted">{common.emptyText}</p>
      ) : (
        <SelectionProvider pageIds={items.map((item) => item.id)}>
          <TableFrame label={text.title}>
            <table className="w-full min-w-max text-small" aria-label={text.title}>
              <thead className="border-b border-border">
                <tr>
                  <th scope="col" className="w-12 px-1">
                    {canManage ? <SelectAllCheckbox /> : <span className="sr-only">{tools.columns.title}</span>}
                  </th>
                  <SortHeader label={tools.columns.title} href={sortHref("title")} direction={direction("title")} />
                  <SortHeader label={tools.columns.kind} href={sortHref("kind")} direction={direction("kind")} className="hidden md:table-cell" />
                  <SortHeader label={tools.columns.status} href={sortHref("status")} direction={direction("status")} />
                  <SortHeader label={tools.columns.updated} href={sortHref("updated")} direction={direction("updated")} className="hidden lg:table-cell" />
                  <th scope="col" className="px-3 py-2 text-left">
                    <span className="sr-only">{common.actions}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-border align-top last:border-b-0">
                    <td className="px-1">{canManage ? <SelectRowCheckbox id={item.id} name={item.title} /> : null}</td>
                    <td className="min-w-48 max-w-xs p-3">
                      <Link href={`/admin/pages/${item.id}`} className="font-semibold underline-offset-2 hover:underline">
                        {item.title}
                      </Link>
                      <p className="text-caption text-muted">/{item.slug === "accueil" ? "" : item.slug}</p>
                    </td>
                    <td className="hidden p-3 md:table-cell">
                      <StatusBadge tone="outline">{text.kinds[item.kind]}</StatusBadge>
                    </td>
                    <td className="p-3">
                      <div className="flex flex-col items-start gap-2">
                        <StatusBadge tone={PUBLICATION_TONES[item.status]}>{messages.admin.status[item.status]}</StatusBadge>
                        {item.hasUnpublishedChanges && item.status === "published" ? <StatusBadge tone="primary">{text.unpublishedChanges}</StatusBadge> : null}
                      </div>
                    </td>
                    <td className="hidden whitespace-nowrap p-3 text-caption text-muted lg:table-cell">
                      <time dateTime={item.updatedAt.toISOString()}>{dateFormat.format(item.updatedAt)}</time>
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/admin/pages/${item.id}`} className={buttonClasses("outline", "sm")}>
                          {canManage ? text.edit : text.view}
                        </Link>
                        <a href={`/admin/pages/${item.id}/apercu`} target="_blank" rel="noopener" className={buttonClasses("ghost", "sm")}>
                          <Eye size={20} strokeWidth={2} aria-hidden="true" />
                          {text.preview}
                          <span className="sr-only"> : {item.title}</span>
                        </a>
                        {canManage && item.kind === "institutional" ? (
                          <>
                            <ActionButton action={duplicatePageAction} label={text.duplicate} ariaLabel={`${text.duplicate} : ${item.title}`} fields={{ id: item.id }} />
                            <ActionButton
                              action={deletePageAction}
                              label={text.delete}
                              fields={{ id: item.id }}
                              variant="ghost"
                              confirm={{ title: text.deleteConfirm.title, message: text.deleteConfirm.message.replace("{title}", item.title), confirmLabel: text.deleteConfirm.confirm }}
                            />
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableFrame>
          {canManage ? <PageBulkBar /> : null}
        </SelectionProvider>
      )}
    </section>
  );
}
