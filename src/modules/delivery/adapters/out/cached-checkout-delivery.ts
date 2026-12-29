import { unstable_cache } from "next/cache";
import type { CheckoutDelivery, CheckoutDeliveryOptions } from "../../ports/checkout-delivery";
import { DELIVERY_REFRESH } from "../../ports/refresh-targets";

// The reminder under the cart total is in the storefront shell: the options are read on every public page. Cached for
// display only, invalidated by every delivery write (tag); the submission of an order checks them live.
export class CachedCheckoutDelivery implements CheckoutDelivery {
  readonly options: () => Promise<CheckoutDeliveryOptions>;

  constructor(source: CheckoutDelivery) {
    this.options = unstable_cache(() => source.options(), ["checkout-delivery-options"], { tags: [...DELIVERY_REFRESH.tags], revalidate: 300 });
  }
}
