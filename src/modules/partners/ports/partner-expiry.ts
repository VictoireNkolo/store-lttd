// Reading side of the partner expiry task: a count only.
export interface PartnerExpiryReader {
  // Live (not trashed) partners whose end date passed in [from, to).
  countEndedBetween(from: Date, to: Date): Promise<number>;
}
