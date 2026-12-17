import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { media } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { MediaNotFound } from "@/modules/media/application/media-errors";
import { toSummary } from "@/modules/media/application/media-summary";
import { CopyUrlButton } from "@/modules/media/adapters/ui/copy-url-button";
import { DeleteMediaButton } from "@/modules/media/adapters/ui/delete-media-button";
import { MediaDetailsForm } from "@/modules/media/adapters/ui/media-details-form";
import { MediaCropEditor } from "@/modules/media/adapters/ui/media-crop-editor";
import { defaultCropRatio } from "@/modules/media/application/crop-area";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { ReplaceFileForm } from "@/modules/media/adapters/ui/replace-file-form";
import { UsageList } from "@/modules/media/adapters/ui/usage-list";
import { getMessages } from "@/shared/i18n/messages";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";

type Params = Promise<{ id: string }>;

async function loadDetail(id: string) {
  try {
    return await media.library.detail(id);
  } catch (error) {
    if (error instanceof MediaNotFound) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  try {
    return { title: (await media.library.detail(id)).media.originalName };
  } catch {
    return { title: getMessages().admin.media.title };
  }
}

export default async function MediaDetailPage({ params }: { params: Params }) {
  const actor = await requireAdminPermission("media", "read");
  const { id } = await params;
  const messages = getMessages().admin;
  const text = messages.media;
  const { media: item, usages } = await loadDetail(id);
  const summary = toSummary(item);
  const canManage = can(actor.permissions, "media", "manage");
  const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Douala" });

  return (
    <section className="flex flex-col gap-5">
      <Link href="/admin/medias" className="inline-flex min-h-11 items-center gap-1 self-start text-small text-muted hover:text-text">
        <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        {text.back}
      </Link>
      <header>
        <h1 className="break-words font-display text-h1 uppercase leading-tight">{item.originalName}</h1>
      </header>
      {!canManage ? <ReadOnlyBanner>{messages.common.readOnly}</ReadOnlyBanner> : null}

      <div className="grid gap-5 xl:grid-cols-2">
        <div className="flex flex-col gap-4 rounded-m border border-border bg-surface p-4 md:p-5">
          <h2 className="font-heading text-h4 font-extrabold">{text.preview}</h2>
          <div className="relative aspect-video w-full overflow-hidden rounded-m bg-surface-2">
            <MediaImage media={summary} sizes="(min-width: 1280px) 40rem, 100vw" fit="contain" priority />
          </div>
          <dl className="grid grid-cols-2 gap-3 text-small">
            <div>
              <dt className="text-muted">{text.info.type}</dt>
              <dd>{item.mime}</dd>
            </div>
            <div>
              <dt className="text-muted">{text.info.weight}</dt>
              <dd>{text.info.kb.replace("{count}", String(item.sizeKb))}</dd>
            </div>
            {item.width && item.height ? (
              <div>
                <dt className="text-muted">{text.info.dimensions}</dt>
                <dd>{text.info.pixels.replace("{width}", String(item.width)).replace("{height}", String(item.height))}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-muted">{text.info.date}</dt>
              <dd>{date.format(item.createdAt)}</dd>
            </div>
          </dl>
          <CopyUrlButton path={summary.url} />
        </div>

        <div className="flex flex-col gap-5 rounded-m border border-border bg-surface p-4 md:p-5">
          <MediaDetailsForm media={summary} focal={item.focal} readOnly={!canManage} />
        </div>
      </div>

      {canManage && summary.kind === "image" ? (
        <section className="flex flex-col gap-4 rounded-m border border-border bg-surface p-4 md:p-5">
          <MediaCropEditor mediaId={item.id} revision={item.revision} crop={item.crop} defaultRatio={defaultCropRatio(item.folder)} />
        </section>
      ) : null}

      <section aria-labelledby="usages-title" className="flex flex-col gap-3 rounded-m border border-border bg-surface p-4 md:p-5">
        <h2 id="usages-title" className="font-heading text-h4 font-extrabold">
          {text.usages.title}
        </h2>
        {usages.length === 0 ? (
          <p className="text-small text-muted">{text.usages.none}</p>
        ) : (
          <UsageList usages={usages} renderLink={(href, label) => <Link href={href} className="underline">{label}</Link>} />
        )}
      </section>

      {canManage ? (
        <section className="flex flex-col gap-5 rounded-m border border-border bg-surface p-4 md:p-5">
          <ReplaceFileForm mediaId={item.id} />
          <DeleteMediaButton mediaId={item.id} />
        </section>
      ) : null}
    </section>
  );
}
