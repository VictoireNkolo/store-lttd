import { DomainError } from "@/shared/kernel/errors";

export type ZoneStatus = "draft" | "published" | "hidden" | "archived";

export type DeliveryZoneDraft = {
  name: string;
  // FCFA; null = "à confirmer".
  fee: number | null;
  leadTime: string;
  status: ZoneStatus;
  position: number;
};

export type DeliveryZone = DeliveryZoneDraft & { id: string };

// Reception modes and checkout rules (docs/back-office/09 §3).
export type DeliveryOptions = {
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  pickupAddress: string;
  emailRequired: boolean;
  addressRequired: boolean;
  checkoutNotice: string;
  // Delivery reminder under the cart total, in the cart page and the drawer (decision of 17 Dec 2026).
  cartReassurance: string;
  // Texts of the order confirmation modal (docs/front-office/06 §4).
  confirmationTitle: string;
  confirmationLabel: string;
  confirmationText: string;
};

export const DEFAULT_DELIVERY_OPTIONS: DeliveryOptions = {
  deliveryEnabled: true,
  pickupEnabled: true,
  pickupAddress: "Boutique LTDD, Nouvelle route Tam-tam, Yaoundé",
  emailRequired: false,
  addressRequired: true,
  checkoutNotice: "",
  cartReassurance: "",
  confirmationTitle: "Confirmer votre commande",
  confirmationLabel: "Je confirme ma commande",
  confirmationText: "Votre commande sera transmise au manager, qui vous recontactera sous peu.",
};

// FCFA, or empty for "à confirmer".
export function isValidFee(fee: number | null): boolean {
  return fee === null || (Number.isInteger(fee) && fee >= 0);
}

export class NoReceptionMode extends DomainError {
  constructor() {
    super("NO_RECEPTION_MODE", "At least one reception mode must stay enabled.");
  }
}

export class DeliveryZoneNotFound extends DomainError {
  constructor() {
    super("NOT_FOUND", "Delivery zone not found.");
  }
}

export class InvalidDeliveryFee extends DomainError {
  constructor() {
    super("INVALID_FEE", "The fee must be a non-negative integer of FCFA, or empty.");
  }
}
