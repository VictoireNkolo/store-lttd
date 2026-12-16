import type { Metadata } from "next";
import Link from "next/link";
import { media } from "@/composition-root";
import { MEDIA_FOLDERS, type PublicMediaFolder, type MediaKind } from "@/modules/media/application/media";
import { toSummary } from "@/modules/media/application/media-summary";
import { LibraryUpload } from "@/modules/media/adapters/ui/library-upload";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { AdminTabs } from "@/shared/ui/admin-tabs";
import { buttonClasses } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";
import { Pagination } from "@/shared/ui/pagination";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { StatusBadge } from "@/shared/ui/status-badge";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().admin.media.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const KINDS: MediaKind[] = ["image", "svg", "pdf"];

function single(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

export default async function MediaLibraryPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("media", "read");
  const params = await searchParams;
  const messages = getMessages().admin;
  const text = messages.media;

  const folder = MEDIA_FOLDERS.find((candidate) => candidate === single(params.dossier));
  const kind = KINDS.find((candidate) => candidate === single(params.type));
  const search = single(params.q)?.slice(0, 100);
  const page = Math.max(1, Number.parseInt(single(params.page) ?? "1", 10) || 1);
  const list = await media.library.list({ folder, kind, search, page });
  const canManage = can(actor.permissions, "media", "manage");

  const query = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams();
    const current: Record<string, string | undefined> = { dossier: folder, type: kind, q: search, ...changes };
    for (const [key, value] of Object.entries(current)) if (value) next.set(key, value);
    return `/admin/medias${next.size > 0 ? `?${next}` : ""}`;
  };

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
        <p className="mt-2 text-small text-muted">{text.intro}</p>
      </header>

      {!canManage ? <ReadOnlyBanner>{messages.common.readOnly}</ReadOnlyBanner> : null}
      {single(params.supprime) ? <FormMessage tone="success">{text.deleted}</FormMessage> : null}
      {canManage ? <LibraryUpload defaultFolder={folder ?? "products"} /> : null}

      <AdminTabs
        label={text.filters.folder}
        active={folder ?? "all"}
        tabs={[
          { id: "all", label: text.folders.all, href: query({ dossier: undefined, page: undefined }) },
          ...MEDIA_FOLDERS.map((value: PublicMediaFolder) => ({ id: value, label: text.folders[value], href: query({ dossier: value, page: undefined }) })),
        ]}
      />

      <form method="get" role="search" className="grid gap-3 rounded-m border border-border bg-surface p-4 md:grid-cols-3 md:items-end">
        {folder ? <input type="hidden" name="dossier" value={folder} /> : null}
        <TextField label={text.searchLabel} name="q" type="search" defaultValue={search} placeholder={text.searchPlaceholder} />
        <SelectField
          label={text.filters.kind}
          name="type"
          defaultValue={kind ?? ""}
          placeholder={text.kinds.all}
          options={KINDS.map((value) => ({ value, label: text.kinds[value] }))}
        />
        <div className="flex gap-2">
          <button type="submit" className={buttonClasses("outline")}>
            {messages.common.filter}
          </button>
          <Link href={query({ q: undefined, type: undefined, page: undefined })} className={buttonClasses("ghost")}>
            {messages.common.clearFilters}
          </Link>
        </div>
      </form>

      <p className="text-small text-muted" aria-live="polite">
        {text.count.replace("{count}", String(list.total))}
      </p>

      {list.items.length === 0 ? (
        <div className="rounded-m border border-border bg-surface p-6 text-center">
          <p className="font-heading font-bold">{messages.common.emptyTitle}</p>
          <p className="text-small text-muted">{messages.common.emptyText}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">
          {list.items.map(({ media: item, usageCount }) => {
            const summary = toSummary(item);
            return (
              <li key={item.id} className="overflow-hidden rounded-m border border-border bg-surface">
                <Link href={`/admin/medias/${item.id}`} aria-label={text.open.replace("{name}", item.originalName)} className="flex flex-col">
                  <span className="relative block aspect-square w-full bg-surface-2">
                    <MediaImage media={summary} sizes="(min-width: 1280px) 16rem, (min-width: 768px) 25vw, 50vw" fit={item.folder === "brand" || item.folder === "partners" ? "contain" : "cover"} focal={item.focal} />
                  </span>
                  <span className="flex flex-col gap-1 p-3">
                    <span className="truncate text-small font-semibold">{item.originalName}</span>
                    <span className="flex flex-wrap gap-1">
                      {item.alt === "" ? <StatusBadge tone="danger">{text.missingAlt}</StatusBadge> : null}
                      <span className="text-caption text-muted">{usageCount > 0 ? text.usedTimes.replace("{count}", String(usageCount)) : text.unused}</span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination page={list.page} pageCount={list.pageCount} hrefFor={(target) => query({ page: target > 1 ? String(target) : undefined })} labels={messages.common} />
    </section>
  );
}
