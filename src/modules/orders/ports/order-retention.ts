// Retention of the orders (decision D12: 3 years by default). The amounts, lines and statuses are kept for the
// statistics; what identifies the customer is erased.
export const ANONYMIZED_CUSTOMER_NAME = "Client anonymisé";

export interface OrderRetention {
  // Anonymizes every order created before the cutoff that is not anonymized yet; returns how many.
  anonymizeCreatedBefore(cutoff: Date, at: Date): Promise<number>;
}
