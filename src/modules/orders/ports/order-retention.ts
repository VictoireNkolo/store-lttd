// Retention of the orders (decision D12: 3 years by default). The amounts, lines and statuses are kept for the
// statistics; what identifies the customer is erased.
// A stored value, not interface text: it replaces the customer name in the database and is shown as it is in the
// order screens. The rule (anonymize rather than delete) is awaiting validation: it is isolated in this port and in
// PrismaOrderRetention, which is the only place to change to delete the orders instead.
export const ANONYMIZED_CUSTOMER_NAME = "Client anonymisé";

export interface OrderRetention {
  // Anonymizes every order created before the cutoff that is not anonymized yet; returns how many.
  anonymizeCreatedBefore(cutoff: Date, at: Date): Promise<number>;
}
