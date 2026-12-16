import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import type { CheckoutDeliveryOptions } from "../../ports/checkout-delivery";

// Zones, fees and lead times of the "Livraison et retours" page, kept up to date in /admin/livraison (FO-07 §7).
export function DeliveryZonesSection({ options }: { options: CheckoutDeliveryOptions }) {
  const text = getMessages().deliveryZones;
  return (
    <div className="flex flex-col gap-6 py-5" data-testid="delivery-zones">
      {options.deliveryEnabled ? (
        <section aria-labelledby="delivery-zones-title" className="flex flex-col gap-3">
          <h2 id="delivery-zones-title" className="font-display text-h3 uppercase">
            {text.title}
          </h2>
          {options.zones.length === 0 ? (
            <p className="text-muted">{text.empty}</p>
          ) : (
            <div className="overflow-x-auto rounded-m border border-border">
              <table className="w-full text-left text-small">
                <thead className="bg-surface-2 font-heading uppercase">
                  <tr>
                    <th scope="col" className="p-3">
                      {text.zone}
                    </th>
                    <th scope="col" className="p-3">
                      {text.fee}
                    </th>
                    <th scope="col" className="p-3">
                      {text.leadTime}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {options.zones.map((zone) => (
                    <tr key={zone.id} className="border-t border-border">
                      <th scope="row" className="p-3 font-bold">
                        {zone.name}
                      </th>
                      <td className="p-3 font-heading font-black tabular-nums">{zone.fee === null ? text.feeToConfirm : formatPrice(fcfa(zone.fee))}</td>
                      <td className="p-3">{zone.leadTime}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
      {options.pickupEnabled ? (
        <section aria-labelledby="delivery-pickup-title" className="flex flex-col gap-2">
          <h2 id="delivery-pickup-title" className="font-display text-h3 uppercase">
            {text.pickupTitle}
          </h2>
          <p>
            <span className="font-heading font-bold">{text.pickupFree}</span> · {text.pickupAddress.replace("{address}", options.pickupAddress)}
          </p>
        </section>
      ) : null}
    </div>
  );
}
