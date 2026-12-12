import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { media, pages } from "@/composition-root";
import { PageBlocksView } from "@/modules/content/adapters/ui/page-blocks-view";
import { mediaIdsOfBlocks } from "@/modules/content/application/page-blocks";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { getMessages } from "@/shared/i18n/messages";

export const metadata: Metadata = { title: getMessages().contentPages.admin.pages.preview, robots: { index: false, follow: false } };

// Preview of the draft (or of one version) inside the admin, before publishing (BO-07.1).
export default async function PagePreview({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ version?: string }> }) {
  await requireAdminPermission("pages", "read");
  const { id } = await params;
  const { version: versionId } = await searchParams;
  const page = await pages.queries.findById(id);
  if (!page) notFound();
  const version = versionId ? await pages.queries.findVersion(id, versionId) : null;
  if (versionId && !version) notFound();

  const content = version?.content ?? page.draft;
  const text = getMessages().contentPages;
  const summaries = await media.library.summaries(mediaIdsOfBlocks(content.blocks));
  const images: Record<string, MediaSummary> = Object.fromEntries(summaries.map((summary) => [summary.id, summary]));

  return (
    <article className="flex flex-col gap-5">
      <p role="status" className="rounded-m border border-border bg-surface-2 px-4 py-3 text-small text-muted">
        {text.admin.pages.previewBanner}
      </p>
      <header className="flex flex-col gap-3 py-5">
        <h1 className="font-display text-h1 uppercase leading-tight">{content.title}</h1>
        {content.lead ? <p className="max-w-prose text-body-l text-muted">{content.lead}</p> : null}
      </header>
      <PageBlocksView blocks={content.blocks} images={images} tocLabel={text.storefront.page.toc} />
    </article>
  );
}
