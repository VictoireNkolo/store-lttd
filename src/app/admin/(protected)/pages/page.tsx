import type { Metadata } from "next";
import Link from "next/link";
import { pages } from "@/composition-root";
import { createPageAction, deletePageAction, duplicatePageAction } from "@/modules/content/adapters/in/next/page-actions";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { ActionButton } from "@/shared/ui/action-button";
import { ActionForm } from "@/shared/ui/action-form";
import { ItemPanel } from "@/shared/ui/admin-tabs";
import { Button, buttonClasses } from "@/shared/ui/button";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { PUBLICATION_TONES, StatusBadge } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().contentPages.admin.pages.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Douala" });

export default async function PagesPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("pages", "read");
  const canManage = can(actor.permissions, "pages", "manage");
  const text = getMessages().contentPages.admin.pages;
  const common = getMessages().admin.common;
  const raw = (await searchParams).q;
  const search = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
  const items = await pages.queries.list(search || undefined);

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
        <p className="mt-2 text-small text-muted">{text.intro}</p>
      </header>
      {!canManage ? <ReadOnlyBanner>{common.readOnly}</ReadOnlyBanner> : null}

      <form method="get" role="search" className="flex flex-wrap items-end gap-3">
        <TextField label={common.search} name="q" defaultValue={search} placeholder={text.searchPlaceholder} className="min-w-64" />
        <Button type="submit" variant="outline">
          {common.search}
        </Button>
      </form>

      {canManage ? (
        <ItemPanel summary={<span className="font-semibold">{text.add}</span>}>
          <ActionForm action={createPageAction} submitLabel={text.create} variant="primary">
            <TextField label={text.fields.title} name="title" required />
            <TextField label={text.fields.slug} name="slug" required hint={text.slugHint} />
          </ActionForm>
        </ItemPanel>
      ) : null}

      <div className="flex flex-col gap-3">
        {items.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-m border border-border bg-surface p-4">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Link href={`/admin/pages/${item.id}`} className="font-semibold underline-offset-2 hover:underline">
                {item.title}
              </Link>
              <span className="text-small text-muted">/{item.slug === "accueil" ? "" : item.slug}</span>
            </div>
            <StatusBadge tone="outline">{text.kinds[item.kind]}</StatusBadge>
            <StatusBadge tone={PUBLICATION_TONES[item.status]}>{getMessages().admin.status[item.status]}</StatusBadge>
            {item.hasUnpublishedChanges && item.status === "published" ? <StatusBadge tone="primary">{text.unpublishedChanges}</StatusBadge> : null}
            <time dateTime={item.updatedAt.toISOString()} className="text-caption text-muted">
              {dateFormat.format(item.updatedAt)}
            </time>
            <Link href={`/admin/pages/${item.id}`} className={buttonClasses("outline")}>
              {canManage ? text.edit : text.view}
            </Link>
            {canManage && item.kind === "institutional" ? (
              <>
                <ActionButton action={duplicatePageAction} label={text.duplicate} fields={{ id: item.id }} />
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
        ))}
        {items.length === 0 ? <p className="text-muted">{common.emptyText}</p> : null}
      </div>
    </section>
  );
}
