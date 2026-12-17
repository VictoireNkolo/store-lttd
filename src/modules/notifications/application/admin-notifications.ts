import type { TeamDirectory } from "@/modules/identity/ports/team-directory";
import type { Clock } from "@/shared/kernel/clock";
import type { AdminNotificationRequest, AdminNotifier } from "../ports/admin-notifier";
import type { NotificationRepository } from "../ports/notification-repository";
import { NOTIFICATION_PANEL_SIZE, type AdminNotification } from "./admin-notification";

const DAY_MS = 86_400_000;

// Producer side (decision of 17 Dec 2026): stored in the caller's transaction, one per recipient.
export class NotifyAdmins implements AdminNotifier {
  constructor(private readonly deps: { notifications: NotificationRepository; team: TeamDirectory }) {}

  async notify(request: AdminNotificationRequest): Promise<void> {
    const recipients = await this.deps.team.activeUserIdsReading(request.permission);
    if (recipients.length === 0) return;
    await this.deps.notifications.addUnlessUnread(recipients.map((userId) => ({ userId, ...request })));
  }
}

// Reader side: the counter and the panel of the top bar. `permissions` are the modules the role reads now: a user who
// lost a permission no longer sees its notifications.
export class AdminInbox {
  constructor(private readonly deps: { notifications: NotificationRepository; clock: Clock }) {}

  latest(userId: string, permissions: readonly string[]): Promise<AdminNotification[]> {
    return this.deps.notifications.latestFor(userId, permissions, NOTIFICATION_PANEL_SIZE);
  }

  unreadCount(userId: string, permissions: readonly string[]): Promise<number> {
    return this.deps.notifications.countUnread(userId, permissions);
  }

  // The admin screen the notification leads to, or null when it is not the user's or of a module the role no longer reads.
  async markRead(userId: string, permissions: readonly string[], id: string): Promise<string | null> {
    return (await this.deps.notifications.markRead(userId, id, permissions, this.deps.clock.now()))?.href ?? null;
  }

  markAllRead(userId: string, permissions: readonly string[]): Promise<number> {
    return this.deps.notifications.markAllRead(userId, permissions, this.deps.clock.now());
  }
}

// Scheduled task: read notifications are deleted after the delay of Paramètres > Conservation.
export class PurgeReadNotifications {
  constructor(private readonly deps: { notifications: NotificationRepository; clock: Clock; readNotificationsDays: () => Promise<number> }) {}

  async execute(): Promise<{ deleted: number }> {
    const days = Math.max(1, await this.deps.readNotificationsDays());
    return { deleted: await this.deps.notifications.deleteReadBefore(new Date(this.deps.clock.now().getTime() - days * DAY_MS)) };
  }
}
