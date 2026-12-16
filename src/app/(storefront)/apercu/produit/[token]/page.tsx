import type { Metadata } from "next";
import { settings, storefront } from "@/composition-root";
import { ProductPreviewModal } from "@/modules/catalog/adapters/ui/product-preview-modal";
import { previewSecret } from "@/shared/http/preview-secret";
import { getMessages } from "@/shared/i18n/messages";
import { verifyPreviewToken } from "@/shared/kernel/preview-token";

export const metadata: Metadata = { title: getMessages().adminShell.products.preview.banner, robots: { index: false, follow: false }, referrer: "no-referrer" };

// Never cached: the page shows an unpublished item for a few minutes to whoever holds the signed link.
export const dynamic = "force-dynamic";

// Preview of a product, draft or not: the modal of the storefront as it will appear once published (BO-03.5).
// The token only opens the page; ordering is disabled in the modal, and the server refuses an unpublished product anyway.
export default async function ProductPreviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const text = getMessages().adminShell.products.preview;
  const secret = previewSecret();
  const subject = secret ? verifyPreviewToken(token, secret, new Date()) : null;
  const product = subject?.kind === "product" ? await storefront.catalog.previewProduct(subject.id) : null;

  if (!product) {
    return (
      <section className="mx-auto flex max-w-container flex-col gap-4 px-4 py-9" data-testid="preview-expired">
        <p role="alert" className="rounded-m border border-border bg-surface-2 px-4 py-3">
          {secret ? text.expired : text.unavailable}
        </p>
      </section>
    );
  }

  const whatsapp = await settings.reader.get("whatsapp");
  return <ProductPreviewModal product={product} whatsappNumber={whatsapp.number} notice={text.banner} />;
}
