import type { Metadata } from "next";
import { catalogShell, settings } from "@/composition-root";
import { RestoreButton } from "@/modules/catalog/adapters/ui/restore-button";
import type { TrashKind } from "@/modules/catalog/ports/catalog-trash";
import { requireAdminActor, requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can, type PermissionKey } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { BUSINESS_TIME_ZONE } from "@/shared/kernel/clock";
import { StatusBadge } from "@/shared/ui/status-badge";

export const metadata: Metadata = { title: getMessages().adminShell.trash.title };

const DAY_MS = 86_400_000;
const PERMISSION: Record<TrashKind, PermissionKey> = { product: "products", series: "series", brand: "series", category: "categories", categoryType: "categories" };

// Trash of the catalog (BO-03.4): what was deleted in the last 30 days, with its restoration. The purge is the
// scheduled task `POST /api/cron/trash`.
export default async function TrashPage() {
  const actor = await requireAdminActor();
  const readable = (kind: TrashKind) => can(actor.permissions, PERMISSION[kind], "read");
  if (!(Object.keys(PERMISSION) as TrashKind[]).some(readable)) await requireAdminPermission("products", "read");

  const text = getMessages().adminShell.trash;
  const [items, { trashDays }] = await Promise.all([catalogShell.trash.list(), settings.reader.get("retention")]);
  const visible = items.filter((item) => readable(item.kind));
  const day = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: BUSINESS_TIME_ZONE });
  const days = Math.max(1, trashDays);

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
        <p className="mt-2 text-small text-muted">{text.intro.replace("{days}", String(days))}</p>
      </header>

      {visible.length === 0 ? (
        <p className="rounded-m border border-border bg-surface p-6 text-center text-small text-muted">{text.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3" data-testid="trash-list">
          {visible.map((item) => (
            <li key={`${item.kind}-${item.id}`} className="flex flex-col gap-3 rounded-m border border-border bg-surface p-4 md:flex-row md:items-start md:justify-between">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone="neutral">{text.kinds[item.kind]}</StatusBadge>
                  <span className="font-semibold">{item.name}</span>
                  {item.detail ? <span className="text-caption text-muted">{item.detail}</span> : null}
                </p>
                <p className="text-caption text-muted">{text.deletedOn.replace("{date}", day.format(item.deletedAt))}</p>
                <p className="text-caption text-muted">{text.purgedOn.replace("{date}", day.format(new Date(item.deletedAt.getTime() + days * DAY_MS)))}</p>
              </div>
              {can(actor.permissions, PERMISSION[item.kind], "manage") ? <RestoreButton kind={item.kind} id={item.id} name={item.name} /> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
