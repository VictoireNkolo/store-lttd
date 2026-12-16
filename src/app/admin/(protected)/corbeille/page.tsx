import type { Metadata } from "next";
import { adminTrash, settings } from "@/composition-root";
import { requireAdminActor, requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { BUSINESS_TIME_ZONE } from "@/shared/kernel/clock";
import { StatusBadge } from "@/shared/ui/status-badge";
import { TrashRestoreButton } from "@/shared/ui/trash-restore-button";
import { restoreTrashedItemAction } from "./actions";

export const metadata: Metadata = { title: getMessages().adminShell.trash.title };

const DAY_MS = 86_400_000;

// Trash of the administration (BO-03.4): what was deleted in the last 30 days, in every module, with its
// restoration. Each person sees the kinds of items they have the right to read. The purge is the scheduled task
// `POST /api/cron/trash`.
export default async function TrashPage() {
  const actor = await requireAdminActor();
  const canRead = (permission: Parameters<typeof can>[1]) => can(actor.permissions, permission, "read");
  // A person who can read no kind of item has no business here: the refusal is journaled like any other.
  if (!adminTrash.permissions().some(canRead)) await requireAdminPermission("products", "read");
  const [items, { trashDays }] = await Promise.all([adminTrash.list(canRead), settings.reader.get("retention")]);

  const text = getMessages().adminShell.trash;
  const day = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: BUSINESS_TIME_ZONE });
  const days = Math.max(1, trashDays);
  const kindLabels = text.kinds as Record<string, string>;

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
        <p className="mt-2 text-small text-muted">{text.intro.replace("{days}", String(days))}</p>
      </header>

      {items.length === 0 ? (
        <p className="rounded-m border border-border bg-surface p-6 text-center text-small text-muted">{text.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3" data-testid="trash-list">
          {items.map((item) => {
            const permission = adminTrash.permissionOf(item.kind);
            return (
              <li key={`${item.kind}-${item.id}`} className="flex flex-col gap-3 rounded-m border border-border bg-surface p-4 md:flex-row md:items-start md:justify-between">
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone="neutral">{kindLabels[item.kind] ?? item.kind}</StatusBadge>
                    <span className="font-semibold">{item.name}</span>
                    {item.detail ? <span className="text-caption text-muted">{item.detail}</span> : null}
                  </p>
                  <p className="text-caption text-muted">{text.deletedOn.replace("{date}", day.format(item.deletedAt))}</p>
                  <p className="text-caption text-muted">{text.purgedOn.replace("{date}", day.format(new Date(item.deletedAt.getTime() + days * DAY_MS)))}</p>
                </div>
                {permission && can(actor.permissions, permission, "manage") ? <TrashRestoreButton kind={item.kind} id={item.id} name={item.name} restore={restoreTrashedItemAction} /> : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
