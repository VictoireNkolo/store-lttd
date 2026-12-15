// Retention of the orders (decision of 15 Dec 2026: deleted after 12 months by default, Settings > Conservation).
export interface OrderRetention {
  // Deletes every order created before the cutoff, with its lines and its history; returns how many.
  deleteCreatedBefore(cutoff: Date): Promise<number>;
}
