// Reading side of the consent expiry task: counts only (no personal data leave the module).
export interface ConsentExpiryReader {
  // Live (not trashed) ambassadors whose consent ended in [from, to).
  countEndedBetween(from: Date, to: Date): Promise<number>;
  // Live, published ambassadors whose consent ends in [from, to).
  countEndingBetween(from: Date, to: Date): Promise<number>;
}
