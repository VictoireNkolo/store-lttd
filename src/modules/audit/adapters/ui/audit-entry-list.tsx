import Link from "next/link";
import { getMessages } from "@/shared/i18n/messages";
import { StatusBadge } from "@/shared/ui/status-badge";
import type { AuditRow } from "../../application/search-audit-log";

const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "medium", timeZone: "Africa/Douala" });

// Where the element of an entry can be opened in the admin; unknown types stay plain text.
function elementHref(type: string | null, id: string | null): string | null {
  if (!type || !id) return null;
  switch (type) {
    case "Product":
      return `/admin/produits/${encodeURIComponent(id)}`;
    case "User":
      return "/admin/utilisateurs";
    case "Role":
      return "/admin/utilisateurs?onglet=roles";
    case "Setting":
    case "Integration":
      return "/admin/parametres";
    default:
      return null;
  }
}

function labelOf(labels: Record<string, string>, key: string): string {
  return labels[key] ?? key;
}

export function AuditEntryList({ rows }: { rows: AuditRow[] }) {
  const text = getMessages().admin.audit;
  const actions = text.actions as Record<string, string>;
  const modules = text.modules as Record<string, string>;

  return (
    <ul className="flex flex-col gap-3" aria-label={text.entriesLabel}>
      {rows.map((row) => {
        const href = elementHref(row.entityType, row.entityId);
        return (
          <li key={row.id} className="rounded-m border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small">
              <time dateTime={row.createdAt.toISOString()} className="text-muted">
                {dateTime.format(row.createdAt)}
              </time>
              <span className="font-semibold">{row.actor ? row.actor.name : text.system}</span>
              <StatusBadge tone="outline">{labelOf(modules, row.module)}</StatusBadge>
            </div>
            <p className="mt-1 font-semibold">{labelOf(actions, row.action)}</p>
            <p className="break-all text-caption text-muted">{row.action}</p>
            {row.entityType ? (
              <p className="mt-1 break-all text-small">
                <span className="text-muted">{text.element} : </span>
                {href ? (
                  <Link href={href} className="underline hover:text-primary">
                    {row.entityType} {row.entityId}
                    <span className="sr-only"> ({text.viewElement})</span>
                  </Link>
                ) : (
                  <span>
                    {row.entityType} {row.entityId}
                  </span>
                )}
              </p>
            ) : null}
            {row.ip ? <p className="text-caption text-muted">{text.ip.replace("{ip}", row.ip)}</p> : null}
            {row.changes.length > 0 ? (
              <details className="mt-2">
                <summary className="flex min-h-11 cursor-pointer items-center text-small font-semibold">{text.changesTitle}</summary>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-small">
                    <thead>
                      <tr className="border-b border-border text-muted">
                        <th scope="col" className="py-1 pr-3 font-heading text-caption font-bold uppercase tracking-widest">
                          {text.field}
                        </th>
                        <th scope="col" className="py-1 pr-3 font-heading text-caption font-bold uppercase tracking-widest">
                          {text.before}
                        </th>
                        <th scope="col" className="py-1 font-heading text-caption font-bold uppercase tracking-widest">
                          {text.after}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {row.changes.map((change) => (
                        <tr key={change.field} className="border-b border-border align-top">
                          <th scope="row" className="py-1 pr-3 font-normal">
                            {change.field}
                          </th>
                          <td className="break-all py-1 pr-3 text-danger-text">{change.before === "" ? text.emptyValue : change.before}</td>
                          <td className="break-all py-1 text-success">{change.after === "" ? text.emptyValue : change.after}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
