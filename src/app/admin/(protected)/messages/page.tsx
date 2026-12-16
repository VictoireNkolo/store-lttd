import type { Metadata } from "next";
import { contact } from "@/composition-root";
import { archiveMessageAction, deleteMessageAction, markMessageHandledAction } from "@/modules/contact/adapters/in/next/message-actions";
import { messageFilterSchema } from "@/modules/contact/adapters/in/contact-schemas";
import { MessageBulkBar } from "@/modules/contact/adapters/ui/message-bulk-bar";
import { MESSAGE_SORT_FIELDS, excerpt, type ContactMessage, type MessageSortField } from "@/modules/contact/application/contact-message";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { listHref, nextSort, parseSort } from "@/shared/http/list-params";
import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { ItemPanel } from "@/shared/ui/admin-tabs";
import { Button } from "@/shared/ui/button";
import { FilterChips, filterChip, type FilterChip } from "@/shared/ui/filter-chips";
import { ListSearch } from "@/shared/ui/list-search";
import { Pagination } from "@/shared/ui/pagination";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectRowCheckbox, SelectionProvider } from "@/shared/ui/selection";
import { SelectField } from "@/shared/ui/select-field";
import { SortBar } from "@/shared/ui/sort-header";
import { StatusBadge, type StatusTone } from "@/shared/ui/status-badge";

export const metadata: Metadata = { title: getMessages().contentPages.admin.messages.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const TONES: Record<ContactMessage["status"], StatusTone> = { submitted: "primary", handled: "success", archived: "neutral" };
const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Douala" });

const PATH = "/admin/messages";
const DEFAULT_SORT = { field: "date", direction: "desc" } as const;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function originLabel(source: string, origins: Record<string, string>): string {
  return origins[source] ?? source;
}

export default async function MessagesPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("messages", "read");
  const canManage = can(actor.permissions, "messages", "manage");
  const text = getMessages().contentPages.admin.messages;
  const tools = getMessages().adminTools.messages;
  const common = getMessages().admin.common;

  const raw = await searchParams;
  const sort = parseSort<MessageSortField>(raw, MESSAGE_SORT_FIELDS, DEFAULT_SORT);
  const filter = { ...messageFilterSchema.parse({ status: first(raw.statut) || undefined, subject: first(raw.objet) || undefined, search: first(raw.q) || undefined, page: first(raw.page) }), sort };
  const [result, subjects] = await Promise.all([contact.reader.list(filter), contact.reader.subjects()]);

  const href = (changes: Record<string, string | undefined>) => listHref(PATH, raw, changes);
  const sortHref = (field: string) => {
    const next = nextSort(sort, field as MessageSortField);
    return href({ tri: next.field, sens: next.direction });
  };
  const chips = [
    filter.search ? filterChip("q", text.filters.search, filter.search, href({ q: undefined })) : null,
    filter.status ? filterChip("statut", text.filters.status, text.status[filter.status], href({ statut: undefined })) : null,
    filter.subject ? filterChip("objet", text.filters.subject, filter.subject, href({ objet: undefined })) : null,
  ].filter((chip): chip is FilterChip => chip !== null);

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
        <p className="mt-2 text-small text-muted">{text.intro}</p>
      </header>
      {!canManage ? <ReadOnlyBanner>{common.readOnly}</ReadOnlyBanner> : null}

      <form method="get" className="grid gap-4 md:grid-cols-4" role="search">
        {raw.tri ? (
          <>
            <input type="hidden" name="tri" value={sort.field} />
            <input type="hidden" name="sens" value={sort.direction} />
          </>
        ) : null}
        <ListSearch label={text.filters.search} placeholder={text.filters.searchPlaceholder} />
        <SelectField
          label={text.filters.status}
          name="statut"
          defaultValue={filter.status ?? ""}
          placeholder={text.filters.allStatuses}
          options={(["submitted", "handled", "archived"] as const).map((value) => ({ value, label: text.status[value] }))}
        />
        <SelectField label={text.filters.subject} name="objet" defaultValue={filter.subject ?? ""} placeholder={text.filters.allSubjects} options={subjects.map((subject) => ({ value: subject, label: subject }))} />
        <div className="flex items-end gap-3">
          <Button type="submit" variant="outline">
            {common.filter}
          </Button>
        </div>
      </form>

      <FilterChips chips={chips} clearHref={href({ q: undefined, statut: undefined, objet: undefined })} />
      <SortBar columns={MESSAGE_SORT_FIELDS.map((field) => ({ field, label: tools.columns[field] }))} current={sort} hrefFor={sortHref} />
      <p className="text-small text-muted" aria-live="polite">
        {common.results.replace("{count}", String(result.total))}
      </p>

      {result.items.length === 0 ? <p className="text-muted">{text.empty}</p> : null}
      <SelectionProvider pageIds={result.items.map((message) => message.id)}>
        <div className="flex flex-col gap-3">
          {result.items.map((message) => (
            <div key={message.id} className="flex items-start gap-1">
              {canManage ? <SelectRowCheckbox id={message.id} name={message.reference} /> : null}
              <div className="min-w-0 flex-1">
              <ItemPanel
                summary={
                  <>
                    <StatusBadge tone={TONES[message.status]}>{text.status[message.status]}</StatusBadge>
                    <span className="font-semibold">{message.name}</span>
                    <StatusBadge tone="outline">{message.subject}</StatusBadge>
                    <span className="min-w-0 flex-1 truncate text-small text-muted">{excerpt(message.message)}</span>
                    <time dateTime={message.createdAt.toISOString()} className="text-caption text-muted">
                      {dateFormat.format(message.createdAt)}
                    </time>
                  </>
                }
              >
                <dl className="grid gap-3 text-small md:grid-cols-2">
                  <div>
                    <dt className="text-muted">{text.detail.reference}</dt>
                    <dd className="font-semibold">{message.reference}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{text.detail.origin}</dt>
                    <dd>{originLabel(message.source, text.origins)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{text.detail.receivedAt}</dt>
                    <dd>{dateFormat.format(message.createdAt)}</dd>
                  </div>
                  {message.handledAt ? (
                    <div>
                      <dt className="text-muted">{text.detail.handledAt}</dt>
                      <dd>{dateFormat.format(message.handledAt)}</dd>
                    </div>
                  ) : null}
                </dl>
                <div>
                  <h2 className="text-small text-muted">{text.detail.message}</h2>
                  <p className="whitespace-pre-line">{message.message}</p>
                </div>
                {canManage ? (
                  <div className="flex flex-wrap gap-3">
                    {message.status === "submitted" ? <ActionButton action={markMessageHandledAction} label={text.actions.markHandled} fields={{ id: message.id }} variant="primary" /> : null}
                    {message.status !== "archived" ? <ActionButton action={archiveMessageAction} label={text.actions.archive} fields={{ id: message.id }} /> : null}
                    <ActionButton
                      action={deleteMessageAction}
                      label={text.actions.delete}
                      fields={{ id: message.id }}
                      variant="ghost"
                      confirm={{ title: text.deleteConfirm.title, message: text.deleteConfirm.message.replace("{reference}", message.reference), confirmLabel: text.deleteConfirm.confirm }}
                    />
                  </div>
                ) : null}
              </ItemPanel>
              </div>
            </div>
          ))}
        </div>
        {canManage ? <MessageBulkBar /> : null}
      </SelectionProvider>
      <Pagination page={result.page} pageCount={result.pageCount} hrefFor={(page) => href({ page: String(page) })} labels={{ previous: common.previous, next: common.next, pageOf: common.pageOf }} />
    </section>
  );
}
