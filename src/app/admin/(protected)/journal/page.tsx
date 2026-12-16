import type { Metadata } from "next";
import { audit } from "@/composition-root";
import { DEFAULT_AUDIT_SORT, parseAuditFilters, parseAuditSort, toAuditRequest } from "@/modules/audit/adapters/in/audit-filters";
import { AuditEntryList } from "@/modules/audit/adapters/ui/audit-entry-list";
import { AuditFilterForm } from "@/modules/audit/adapters/ui/audit-filter-form";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { AUDIT_SORT_FIELDS, type AuditSortField } from "@/modules/audit/ports/audit-queries";
import { listHref, nextSort } from "@/shared/http/list-params";
import { getMessages } from "@/shared/i18n/messages";
import { FilterChips, filterChip, type FilterChip } from "@/shared/ui/filter-chips";
import { Pagination } from "@/shared/ui/pagination";
import { SortBar } from "@/shared/ui/sort-header";

export const metadata: Metadata = { title: getMessages().admin.audit.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function queryString(filters: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  return query.toString();
}

const PATH = "/admin/journal";

export default async function AuditLogPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPermission("auditLog", "read");
  const params = await searchParams;
  const filters = parseAuditFilters(params);
  const sort = parseAuditSort(params);
  const text = getMessages().admin;
  const result = await audit.search.execute({ ...toAuditRequest(filters), sort, page: filters.page });

  const { page: _page, ...withoutPage } = filters;
  const base = queryString(withoutPage);
  const href = (changes: Record<string, string | undefined>) => listHref(PATH, params, changes);
  const sortHref = (field: string) => {
    const next = nextSort(sort, field as AuditSortField);
    return href({ tri: next.field, sens: next.direction });
  };
  const actions = text.audit.actions as Record<string, string>;
  const modules = text.audit.modules as Record<string, string>;
  const actor = result.options.actors.find((candidate) => candidate.id === filters.user);
  const chips = [
    filters.q ? filterChip("q", text.audit.filters.search, filters.q, href({ q: undefined })) : null,
    filters.user ? filterChip("user", text.audit.filters.user, actor?.name ?? text.audit.filters.system, href({ user: undefined })) : null,
    filters.module ? filterChip("module", text.audit.filters.module, modules[filters.module] ?? filters.module, href({ module: undefined })) : null,
    filters.action ? filterChip("action", text.audit.filters.action, actions[filters.action] ?? filters.action, href({ action: undefined })) : null,
    filters.from ? filterChip("from", text.audit.filters.from, filters.from, href({ from: undefined })) : null,
    filters.to ? filterChip("to", text.audit.filters.to, filters.to, href({ to: undefined })) : null,
  ].filter((chip): chip is FilterChip => chip !== null);
  const sortColumns = AUDIT_SORT_FIELDS.map((field) => ({ field, label: getMessages().adminTools.journal.columns[field] }));

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.audit.title}</h1>
        <p className="mt-2 text-small text-muted">{text.audit.intro}</p>
      </header>
      <AuditFilterForm filters={filters} options={result.options} exportHref={`/admin/journal/export${base ? `?${base}` : ""}`} sort={sort.field === DEFAULT_AUDIT_SORT.field && sort.direction === DEFAULT_AUDIT_SORT.direction ? null : sort} />
      <FilterChips chips={chips} clearHref={href({ q: undefined, user: undefined, module: undefined, action: undefined, from: undefined, to: undefined })} />
      <SortBar columns={sortColumns} current={sort} hrefFor={sortHref} />
      <p role="status" className="text-small text-muted">
        {text.audit.results.replace("{count}", String(result.total))}
      </p>
      {result.rows.length === 0 ? (
        <div className="rounded-m border border-border bg-surface p-6 text-center">
          <p className="text-muted">{text.audit.empty}</p>
        </div>
      ) : (
        <AuditEntryList rows={result.rows} />
      )}
      <Pagination page={result.page} pageCount={result.pageCount} hrefFor={(page) => href({ page: String(page) })} labels={{ previous: text.common.previous, next: text.common.next, pageOf: text.common.pageOf }} />
    </section>
  );
}
