import type { Metadata } from "next";
import { delivery, orders, settings, storefront } from "@/composition-root";
import { BestSellersSection } from "@/modules/catalog/adapters/ui/best-sellers-section";
import { cartReassurance } from "@/modules/content/adapters/in/next/page-view";
import { Checkout } from "@/modules/orders/adapters/ui/checkout";
import { getMessages } from "@/shared/i18n/messages";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: getMessages().commerce.checkout.metaTitle,
  robots: { index: false, follow: false },
};

const BEST_SELLER_COUNT = 4;

// Cart and checkout (docs/front-office/06). Prices and stock are read by the client from POST /api/cart/verify.
export default async function CartPage() {
  const [options, ordering, contact, reassurance, bestSellers] = await Promise.all([
    delivery.storefront.options(),
    orders.settings.get(),
    settings.reader.get("contactDetails"),
    cartReassurance(),
    storefront.catalog.selection("best-sellers", BEST_SELLER_COUNT),
  ]);

  return (
    <Checkout
      delivery={options}
      orderingAvailable={ordering.whatsAppNumber.trim() !== ""}
      contactPhone={contact.phone}
      reassurance={reassurance}
      emptySuggestions={<BestSellersSection products={bestSellers} />}
    />
  );
}
