// "À surveiller" block of the admin dashboard (docs/back-office/04 §3): each module reports its own figures through
// this port, and the dashboard only shows the ones of the modules the role may read (BO-04.4).
export type WatchCode =
  | "draftProducts"
  | "scheduledProducts"
  | "draftPages"
  | "scheduledPosts"
  | "failedPosts"
  | "expiringConsents"
  | "consentsToRegularize"
  | "soldOutPosts"
  | "partnersIncomplete";

export type WatchItem = { code: WatchCode; count: number };

export interface DashboardWatchSource {
  // Only the items with something to report (count above zero).
  watch(now: Date): Promise<WatchItem[]>;
}

export function reported(items: WatchItem[]): WatchItem[] {
  return items.filter((item) => item.count > 0);
}
