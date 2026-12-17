// Public port of the delivery module: what the checkout offers (docs/front-office/06 §3) and what the
// orders module checks again at submission. Only published zones, in their order.
export type CheckoutZone = { id: string; name: string; fee: number | null; leadTime: string };

export type CheckoutDeliveryOptions = {
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  pickupAddress: string;
  emailRequired: boolean;
  addressRequired: boolean;
  checkoutNotice: string;
  cartReassurance: string;
  confirmationTitle: string;
  confirmationLabel: string;
  confirmationText: string;
  zones: CheckoutZone[];
};

export interface CheckoutDelivery {
  options(): Promise<CheckoutDeliveryOptions>;
}
