// Retention of the messages of the contact page (decision D12: 12 months by default).
export interface ContactMessageRetention {
  // Deletes every message received before the cutoff, whatever its status; returns how many.
  deleteReceivedBefore(cutoff: Date): Promise<number>;
}
