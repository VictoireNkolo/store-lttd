import "server-only";
import { notifications } from "@/composition-root";
import { readablePermissions, type requireAdminActor } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { BUSINESS_TIME_ZONE } from "@/shared/kernel/clock";
import type { NotificationBellItem } from "../../ui/notification-bell";

type AdminActor = Awaited<ReturnType<typeof requireAdminActor>>;

const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: BUSINESS_TIME_ZONE });

// The text is written from the template of its kind (messages files), so that the stored notification stays a fact.
function textOf(kind: string, data: Record<string, string | number>): string {
  const text = getMessages().adminShell.notifications;
  const template = (text.kinds as Record<string, string>)[kind] ?? text.fallback;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in data ? String(data[key]) : match));
}

// Counter and panel of the top bar, for the modules the actor's role reads now.
export async function loadNotificationInbox(actor: AdminActor): Promise<{ unread: number; items: NotificationBellItem[] }> {
  const permissions = readablePermissions(actor);
  const [unread, latest] = await Promise.all([notifications.inbox.unreadCount(actor.userId, permissions), notifications.inbox.latest(actor.userId, permissions)]);
  return {
    unread,
    items: latest.map((item) => ({ id: item.id, text: textOf(item.kind, item.data), date: dateTime.format(item.createdAt), unread: item.readAt === null })),
  };
}
