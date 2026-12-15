// Clean-up state of the media (lot 14). A media that is used is "seen used"; once it is no longer used, the first
// pass that notices it records `orphanedSince`; it is deleted only after the grace period. A media that was never
// seen used has no state to trigger the deletion: it is never purged automatically.
export type MediaLifecycleState = { id: string; seenUsed: boolean; orphanedSince: Date | null };

export interface MediaLifecycle {
  // Keyset pagination on the identifier.
  page(afterId: string | null, limit: number): Promise<MediaLifecycleState[]>;
  // Used now: seen used at `at`, and no longer orphaned.
  markUsed(ids: string[], at: Date): Promise<void>;
  // Seen unused: orphaned since `at` (an earlier date is kept).
  markOrphaned(ids: string[], at: Date): Promise<void>;
}
