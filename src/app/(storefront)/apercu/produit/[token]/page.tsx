import type { Metadata } from "next";
import { catalog, media, pricing } from "@/composition-root";
import { previewSecret } from "@/shared/http/preview-secret";
import { getMessages } from "@/shared/i18n/messages";
import { verifyPreviewToken } from "@/shared/kernel/preview-token";
import { fcfa } from "@/shared/kernel/money";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { Price } from "@/shared/ui/price";
import { StatusBadge, PUBLICATION_TONES } from "@/shared/ui/status-badge";

export const metadata: Metadata = { title: getMessages().adminShell.products.preview.banner, robots: { index: false, follow: false } };

// Never cached: the page shows an unpublished item for a few minutes to whoever holds the signed link.
export const dynamic = "force-dynamic";

// Preview of a product, draft or not, in the look of the storefront (BO-03.5). Nothing is published.
export default async function ProductPreviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const text = getMessages().adminShell.products.preview;
  const secret = previewSecret();
  const subject = secret ? verifyPreviewToken(decodeURIComponent(token), secret, new Date()) : null;
  const product = subject?.kind === "product" ? await catalog.queries.productForEditor(subject.id) : null;

  if (!product) {
    return (
      <section className="mx-auto flex max-w-container flex-col gap-4 px-4 py-9" data-testid="preview-expired">
        <p role="alert" className="rounded-m border border-border bg-surface-2 px-4 py-3">
          {secret ? text.expired : text.unavailable}
        </p>
      </section>
    );
  }

  const [grid, [price]] = await Promise.all([catalog.queries.stockGrid(product.id), pricing.display.pricesFor([{ productId: product.id }])]);
  const summaries = await media.library.summaries(product.colorMedia.flatMap((color) => color.mediaIds));
  const images = new Map(summaries.map((summary) => [summary.id, summary]));
  const statuses = getMessages().admin.status;
  const paragraphs = product.descriptionText.split(/\n{2,}/).filter((paragraph) => paragraph.trim() !== "");

  return (
    <article className="mx-auto flex max-w-container flex-col gap-5 px-4 py-6">
      <p role="status" className="rounded-m border border-primary bg-surface-2 px-4 py-3 text-small font-semibold">
        {text.banner}
      </p>
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-h1 uppercase leading-tight">{product.name}</h1>
        <p className="flex flex-wrap items-center gap-3 text-small text-muted">
          {text.reference.replace("{ref}", product.ref)}
          <StatusBadge tone={PUBLICATION_TONES[product.status]}>{statuses[product.status]}</StatusBadge>
        </p>
        <Price amount={fcfa(price?.displayPrice ?? product.basePrice)} className="text-h3" />
        {product.shortDescription ? <p className="max-w-prose text-body-l text-muted">{product.shortDescription}</p> : null}
      </header>

      {product.colorMedia.map((color) => (
        <section key={color.colorId} aria-label={text.colorImages.replace("{color}", color.name)} className="flex flex-col gap-2">
          <h2 className="font-heading text-small font-bold uppercase tracking-widest text-muted">{text.colorImages.replace("{color}", color.name)}</h2>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {color.mediaIds.flatMap((id) => {
              const image = images.get(id);
              return image
                ? [
                    <li key={id} className="relative aspect-4-5 overflow-hidden rounded-m bg-surface-2">
                      <MediaImage media={image} sizes="(min-width: 768px) 25vw, 50vw" />
                    </li>,
                  ]
                : [];
            })}
          </ul>
        </section>
      ))}

      {paragraphs.length > 0 ? (
        <div className="flex max-w-prose flex-col gap-3 text-body">
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      ) : null}

      {grid ? (
        <section className="flex flex-col gap-2">
          <h2 className="font-heading text-small font-bold uppercase tracking-widest text-muted">{text.variants}</h2>
          <ul className="flex flex-wrap gap-2">
            {grid.cells
              .filter((cell) => cell.enabled)
              .map((cell) => (
                <li key={cell.variantId} className="rounded-m border border-border px-3 py-2 text-small">
                  {grid.colors.find((color) => color.id === cell.colorId)?.name} · {cell.size} · {text.stock.replace("{count}", String(cell.stock))}
                </li>
              ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
