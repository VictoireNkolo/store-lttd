export type NewAdminNotification = {
  userId: string;
  kind: string;
  permission: string;
  subjectKey: string;
  data: Record<string, string | number>;
  href: string;
};

export type AdminNotification = NewAdminNotification & { id: string; createdAt: Date; readAt: Date | null };

// Read notifications are deleted after this many days (Paramètres > Conservation); unread ones are kept.
export const DEFAULT_READ_NOTIFICATIONS_DAYS = 30;

// Number of notifications the panel of the top bar shows.
export const NOTIFICATION_PANEL_SIZE = 20;
