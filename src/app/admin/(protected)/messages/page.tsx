import type { Metadata } from "next";
import { contact } from "@/composition-root";
import { archiveMessageAction, deleteMessageAction, markMessageHandledAction } from "@/modules/contact/adapters/in/next/message-actions";
import { messageFilterSchema } from "@/modules/contact/adapters/in/contact-schemas";
import { excerpt, type ContactMessage } from "@/modules/contact/application/contact-message";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { ItemPanel } from "@/shared/ui/admin-tabs";
import { Button } from "@/shared/ui/button";
import { Pagination } from "@/shared/ui/pagination";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { StatusBadge, type StatusTone } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().contentPages.admin.messages.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const TONES: Record<ContactMessage["status"], StatusTone> = { submitted: "primary", handled: "success", archived: "neutral" };
const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Douala" });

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
  const common = getMessages().admin.common;

  const raw = await searchParams;
  const filter = messageFilterSchema.parse({ status: first(raw.statut) || undefined, subject: first(raw.objet) || undefined, search: first(raw.q) || undefined, page: first(raw.page) });
  const [result, subjects] = await Promise.all([contact.reader.list(filter), contact.reader.subjects()]);

  const hrefFor = (page: number) => {
    const query = new URLSearchParams();
    if (filter.status) query.set("statut", filter.status);
    if (filter.subject) query.set("objet", filter.subject);
    if (filter.search) query.set("q", filter.search);
    if (page > 1) query.set("page", String(page));
    return `/admin/messages${query.size > 0 ? `?${query}` : ""}`;
  };

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
        <p className="mt-2 text-small text-muted">{text.intro}</p>
      </header>
      {!canManage ? <ReadOnlyBanner>{common.readOnly}</ReadOnlyBanner> : null}

      <form method="get" className="grid gap-4 md:grid-cols-4" role="search">
        <TextField label={text.filters.search} name="q" defaultValue={filter.search ?? ""} placeholder={text.filters.searchPlaceholder} />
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

      {result.items.length === 0 ? <p className="text-muted">{text.empty}</p> : null}
      <div className="flex flex-col gap-3">
        {result.items.map((message) => (
          <ItemPanel
            key={message.id}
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
        ))}
      </div>
      <Pagination page={result.page} pageCount={result.pageCount} hrefFor={hrefFor} labels={{ previous: common.previous, next: common.next, pageOf: common.pageOf }} />
    </section>
  );
}
