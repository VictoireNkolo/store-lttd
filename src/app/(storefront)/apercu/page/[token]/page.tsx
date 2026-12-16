import type { Metadata } from "next";
import { pages } from "@/composition-root";
import { loadImages } from "@/modules/content/adapters/in/next/page-view";
import { PageBlocksView } from "@/modules/content/adapters/ui/page-blocks-view";
import { PageHeader } from "@/modules/content/adapters/ui/page-header";
import { mediaIdsOfBlocks } from "@/modules/content/application/page-blocks";
import { previewSecret } from "@/shared/http/preview-secret";
import { getMessages } from "@/shared/i18n/messages";
import { verifyPreviewToken } from "@/shared/kernel/preview-token";

export const metadata: Metadata = { title: getMessages().adminTools.preview.title, robots: { index: false, follow: false }, referrer: "no-referrer" };

// Never cached: the page shows an unpublished content for a few minutes to whoever holds the signed link.
export const dynamic = "force-dynamic";

// Preview of a page, draft or not: the same header and blocks as `/[slug]`, with a notice and no way to buy, share or
// order (BO-03.5). The token only opens the page; nothing is published.
export default async function PagePreviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const text = getMessages().adminTools.preview;
  const secret = previewSecret();
  const subject = secret ? verifyPreviewToken(token, secret, new Date()) : null;
  const preview = subject?.kind === "page" ? await pages.preview.execute(subject.id) : null;

  if (!preview) {
    return (
      <section className="mx-auto flex max-w-container flex-col gap-4 px-4 py-9" data-testid="preview-expired">
        <p role="alert" className="rounded-m border border-border bg-surface-2 px-4 py-3">
          {secret ? text.expired : text.unavailable}
        </p>
      </section>
    );
  }

  const { content } = preview;
  const images = await loadImages([...mediaIdsOfBlocks(content.blocks), content.bannerId]);
  return (
    <article>
      <p role="status" className="rounded-m border border-border bg-surface-2 px-4 py-3 text-small text-muted" data-testid="preview-banner">
        {text.banner}
      </p>
      <PageHeader title={content.title} lead={content.lead} banner={content.bannerId ? (images[content.bannerId] ?? null) : null} />
      <PageBlocksView blocks={content.blocks} images={images} tocLabel={getMessages().contentPages.storefront.page.toc} />
    </article>
  );
}
