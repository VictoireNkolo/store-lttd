import type { Metadata } from "next";
import { delivery, orders, settings } from "@/composition-root";
import { Checkout } from "@/modules/orders/adapters/ui/checkout";
import { getMessages } from "@/shared/i18n/messages";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: getMessages().commerce.checkout.metaTitle,
  robots: { index: false, follow: false },
};

// Cart and checkout (docs/front-office/06). Prices and stock are read by the client from POST /api/cart/verify.
export default async function CartPage() {
  const [options, ordering, contact] = await Promise.all([delivery.checkout.options(), orders.settings.get(), settings.reader.get("contactDetails")]);

  return <Checkout delivery={options} orderingAvailable={ordering.whatsAppNumber.trim() !== ""} contactPhone={contact.phone} />;
}
