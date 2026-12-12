import type { Metadata } from "next";
import { audit } from "@/composition-root";
import { parseAuditFilters, toAuditRequest } from "@/modules/audit/adapters/in/audit-filters";
import { AuditEntryList } from "@/modules/audit/adapters/ui/audit-entry-list";
import { AuditFilterForm } from "@/modules/audit/adapters/ui/audit-filter-form";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { Pagination } from "@/shared/ui/pagination";

export const metadata: Metadata = { title: getMessages().admin.audit.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function queryString(filters: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  return query.toString();
}

export default async function AuditLogPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPermission("auditLog", "read");
  const filters = parseAuditFilters(await searchParams);
  const text = getMessages().admin;
  const result = await audit.search.execute({ ...toAuditRequest(filters), page: filters.page });

  const { page: _page, ...withoutPage } = filters;
  const base = queryString(withoutPage);
  const hrefFor = (page: number) => `/admin/journal?${queryString({ ...withoutPage, page: page > 1 ? String(page) : undefined })}`;

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.audit.title}</h1>
        <p className="mt-2 text-small text-muted">{text.audit.intro}</p>
      </header>
      <AuditFilterForm filters={filters} options={result.options} exportHref={`/admin/journal/export${base ? `?${base}` : ""}`} />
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
      <Pagination
        page={result.page}
        pageCount={result.pageCount}
        hrefFor={hrefFor}
        labels={{ previous: text.common.previous, next: text.common.next, pageOf: text.common.pageOf }}
      />
    </section>
  );
}
