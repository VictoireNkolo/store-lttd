import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import type { VerifiedCart } from "./use-cart-verification";

const price = (amount: number) => formatPrice(fcfa(amount));

// Totals as computed by the server (docs/front-office/06 §2): subtotal at the reference prices, discount,
// delivery apart, total. Nothing is added up in the browser.
export function OrderSummary({ cart, itemCount, showDelivery }: { cart: VerifiedCart; itemCount: number; showDelivery: boolean }) {
  const text = getMessages().commerce.checkout;
  const quote = showDelivery ? cart.quote : null;

  let deliveryText = text.deliveryChooseZone;
  if (quote?.mode === "pickup") deliveryText = text.pickupFree;
  else if (quote?.zoneChosen) deliveryText = quote.deliveryFee === null ? text.deliveryToConfirm : price(quote.deliveryFee);
  const total = quote ? quote.total : cart.itemsTotal;
  const plusDelivery = !quote || (quote.mode === "delivery" && quote.deliveryFee === null);

  return (
    <dl className="flex flex-col gap-2 text-small" data-testid="order-summary">
      <div className="flex justify-between gap-3">
        <dt>{text.subtotal.replace("{count}", String(itemCount))}</dt>
        <dd className="tabular-nums">{price(cart.subtotal)}</dd>
      </div>
      {cart.discount > 0 ? (
        <div className="flex justify-between gap-3 text-danger-text">
          <dt>{text.discount}</dt>
          <dd className="tabular-nums">−{price(cart.discount)}</dd>
        </div>
      ) : null}
      <div className="flex justify-between gap-3">
        <dt>{text.delivery}</dt>
        <dd className="tabular-nums">{deliveryText}</dd>
      </div>
      <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3">
        <dt className="font-heading font-bold uppercase">{text.total}</dt>
        <dd className="text-right font-heading text-h4 font-black tabular-nums" data-testid="order-total">
          {price(total)}
          {plusDelivery ? <span className="block text-caption font-bold text-muted">{text.plusDelivery}</span> : null}
        </dd>
      </div>
    </dl>
  );
}
