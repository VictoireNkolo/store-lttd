import Link from "next/link";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { SelectField } from "@/shared/ui/select-field";
import { TextField } from "@/shared/ui/text-field";
import { SYSTEM_ACTOR, type AuditPage } from "../../application/search-audit-log";
import type { AuditFilters } from "../in/audit-filters";

type AuditFilterFormProps = { filters: AuditFilters; options: AuditPage["options"]; exportHref: string };

// Plain GET form: the filters live in the URL, so they survive a reload and feed the CSV export.
export function AuditFilterForm({ filters, options, exportHref }: AuditFilterFormProps) {
  const text = getMessages().admin.audit;
  const actions = text.actions as Record<string, string>;
  const modules = text.modules as Record<string, string>;

  return (
    <form method="get" action="/admin/journal" role="search" aria-label={text.filtersLabel} className="flex flex-col gap-4 rounded-m border border-border bg-surface p-4">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <TextField label={text.filters.search} name="q" type="search" defaultValue={filters.q} placeholder={text.filters.searchPlaceholder} />
        <SelectField
          label={text.filters.user}
          name="user"
          defaultValue={filters.user ?? ""}
          placeholder={text.filters.allUsers}
          options={[
            ...options.actors.map((actor) => ({ value: actor.id, label: `${actor.name} (${actor.email})` })),
            { value: SYSTEM_ACTOR, label: text.filters.system },
          ]}
        />
        <SelectField
          label={text.filters.module}
          name="module"
          defaultValue={filters.module ?? ""}
          placeholder={text.filters.allModules}
          options={options.modules.map((value) => ({ value, label: modules[value] ?? value }))}
        />
        <SelectField
          label={text.filters.action}
          name="action"
          defaultValue={filters.action ?? ""}
          placeholder={text.filters.allActions}
          options={options.actions.map((value) => ({ value, label: actions[value] ?? value }))}
        />
        <TextField label={text.filters.from} name="from" type="date" defaultValue={filters.from} />
        <TextField label={text.filters.to} name="to" type="date" defaultValue={filters.to} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={buttonClasses("primary")}>
          {text.filters.apply}
        </button>
        <Link href="/admin/journal" className={buttonClasses("ghost")}>
          {getMessages().admin.common.clearFilters}
        </Link>
        <a href={exportHref} className={buttonClasses("outline")} download>
          {text.export}
        </a>
      </div>
    </form>
  );
}
