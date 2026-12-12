import Link from "next/link";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { Price } from "@/shared/ui/price";
import { fcfa } from "@/shared/kernel/money";
import type { ProductReference } from "../../ports/product-directory";

type ProductReferenceCardsProps = {
  products: ProductReference[];
  images: Record<string, MediaSummary>;
  // Displayed price by product identifier (computed by the server, never stored).
  prices: Record<string, number>;
  label: string;
};

// Small product cards of the pages that point at products (profile of an ambassador, reward): each opens the product modal.
export function ProductReferenceCards({ products, images, prices, label }: ProductReferenceCardsProps) {
  const text = getMessages().contentPages.storefront.products;
  const shown = products.filter((product) => product.published);
  if (shown.length === 0) return null;
  return (
    <ul aria-label={label} className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {shown.map((product) => {
        const image = product.imageId ? images[product.imageId] : undefined;
        const price = prices[product.id];
        return (
          <li key={product.id} className="flex flex-col gap-2 rounded-m border border-border bg-surface p-2">
            <span className="relative block aspect-square w-full overflow-hidden rounded-m bg-surface-2">{image ? <MediaImage media={image} sizes="(min-width: 768px) 20vw, 45vw" /> : null}</span>
            <span className="font-heading text-small font-bold">{product.name}</span>
            {price !== undefined ? <Price amount={fcfa(price)} /> : null}
            <Link href={`/store/produit/${product.slug}`} className={buttonClasses("outline", "sm")}>
              {text.details}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
