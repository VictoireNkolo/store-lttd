import type { PermissionKey, TeamDirectory } from "@/modules/identity/ports/team-directory";
import type { AdminNotification, NewAdminNotification } from "../application/admin-notification";
import type { AdminNotificationRequest, AdminNotifier } from "../ports/admin-notifier";
import type { NotificationRepository } from "../ports/notification-repository";

export class InMemoryNotificationRepository implements NotificationRepository {
  readonly rows: AdminNotification[] = [];
  private sequence = 0;

  constructor(private readonly now: () => Date = () => new Date(0)) {}

  async addUnlessUnread(notifications: readonly NewAdminNotification[]): Promise<void> {
    for (const notification of notifications) {
      const duplicate = this.rows.some((row) => row.readAt === null && row.userId === notification.userId && row.kind === notification.kind && row.subjectKey === notification.subjectKey);
      if (duplicate) continue;
      this.sequence += 1;
      this.rows.push({ ...notification, id: `notification-${this.sequence}`, createdAt: this.now(), readAt: null });
    }
  }

  async latestFor(userId: string, permissions: readonly string[], limit: number): Promise<AdminNotification[]> {
    return this.visible(userId, permissions)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async countUnread(userId: string, permissions: readonly string[]): Promise<number> {
    return this.visible(userId, permissions).filter((row) => row.readAt === null).length;
  }

  async markRead(userId: string, id: string, permissions: readonly string[], at: Date): Promise<AdminNotification | null> {
    const index = this.rows.findIndex((row) => row.id === id && row.userId === userId && permissions.includes(row.permission));
    const row = this.rows[index];
    if (!row) return null;
    const updated = { ...row, readAt: row.readAt ?? at };
    this.rows[index] = updated;
    return updated;
  }

  async markAllRead(userId: string, permissions: readonly string[], at: Date): Promise<number> {
    let count = 0;
    this.rows.forEach((row, index) => {
      if (row.userId !== userId || row.readAt !== null || !permissions.includes(row.permission)) return;
      this.rows[index] = { ...row, readAt: at };
      count += 1;
    });
    return count;
  }

  async deleteReadBefore(cutoff: Date): Promise<number> {
    const kept = this.rows.filter((row) => row.readAt === null || row.readAt >= cutoff);
    const deleted = this.rows.length - kept.length;
    this.rows.splice(0, this.rows.length, ...kept);
    return deleted;
  }

  private visible(userId: string, permissions: readonly string[]): AdminNotification[] {
    return this.rows.filter((row) => row.userId === userId && permissions.includes(row.permission));
  }
}

// Users of the team by the permissions their role reads.
export class FakeTeamDirectory implements TeamDirectory {
  constructor(private readonly readers: Partial<Record<PermissionKey, string[]>>) {}

  async activeUserIdsReading(permission: PermissionKey): Promise<string[]> {
    return this.readers[permission] ?? [];
  }
}

// Producer side, for the modules that notify: keeps what was asked.
export class RecordingAdminNotifier implements AdminNotifier {
  readonly requests: AdminNotificationRequest[] = [];

  async notify(request: AdminNotificationRequest): Promise<void> {
    this.requests.push(request);
  }
}
