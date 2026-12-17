import type { AdminNotification as AdminNotificationRow, Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { AdminNotification, NewAdminNotification } from "../../application/admin-notification";
import type { NotificationRepository } from "../../ports/notification-repository";

function toDomain(row: AdminNotificationRow): AdminNotification {
  const data = typeof row.data === "object" && row.data !== null && !Array.isArray(row.data) ? (row.data as Record<string, string | number>) : {};
  return { id: row.id, userId: row.userId, kind: row.kind, permission: row.permission, subjectKey: row.subjectKey, data, href: row.href, createdAt: row.createdAt, readAt: row.readAt };
}

function toPrisma(notification: NewAdminNotification): Prisma.AdminNotificationCreateManyInput {
  return { userId: notification.userId, kind: notification.kind, permission: notification.permission, subjectKey: notification.subjectKey, data: notification.data, href: notification.href };
}

export class PrismaNotificationRepository implements NotificationRepository {
  constructor(private readonly client: TransactionClient) {}

  // `skipDuplicates` is ON CONFLICT DO NOTHING: the partial unique index on the unread ones drops a duplicate, also
  // under concurrency.
  async addUnlessUnread(notifications: readonly NewAdminNotification[]): Promise<void> {
    if (notifications.length === 0) return;
    await this.client.adminNotification.createMany({ data: notifications.map(toPrisma), skipDuplicates: true });
  }

  async latestFor(userId: string, permissions: readonly string[], limit: number): Promise<AdminNotification[]> {
    const rows = await this.client.adminNotification.findMany({ where: { userId, permission: { in: [...permissions] } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: limit });
    return rows.map(toDomain);
  }

  countUnread(userId: string, permissions: readonly string[]): Promise<number> {
    return this.client.adminNotification.count({ where: { userId, readAt: null, permission: { in: [...permissions] } } });
  }

  async markRead(userId: string, id: string, permissions: readonly string[], at: Date): Promise<AdminNotification | null> {
    const row = await this.client.adminNotification.findFirst({ where: { id, userId, permission: { in: [...permissions] } } });
    if (!row) return null;
    if (row.readAt) return toDomain(row);
    return toDomain(await this.client.adminNotification.update({ where: { id }, data: { readAt: at } }));
  }

  async markAllRead(userId: string, permissions: readonly string[], at: Date): Promise<number> {
    return (await this.client.adminNotification.updateMany({ where: { userId, readAt: null, permission: { in: [...permissions] } }, data: { readAt: at } })).count;
  }

  async deleteReadBefore(cutoff: Date): Promise<number> {
    return (await this.client.adminNotification.deleteMany({ where: { readAt: { lt: cutoff } } })).count;
  }
}
