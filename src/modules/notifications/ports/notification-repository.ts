import type { AdminNotification, NewAdminNotification } from "../application/admin-notification";

// Right-hand port of the notifications module.
export interface NotificationRepository {
  // Skips a recipient who already holds an unread notification of the same kind about the same subject.
  addUnlessUnread(notifications: readonly NewAdminNotification[]): Promise<void>;
  // Most recent first, only those whose permission is in `permissions`.
  latestFor(userId: string, permissions: readonly string[], limit: number): Promise<AdminNotification[]>;
  countUnread(userId: string, permissions: readonly string[]): Promise<number>;
  // Null when the notification does not exist or belongs to another user.
  markRead(userId: string, id: string, at: Date): Promise<AdminNotification | null>;
  markAllRead(userId: string, at: Date): Promise<number>;
  deleteReadBefore(cutoff: Date): Promise<number>;
}
