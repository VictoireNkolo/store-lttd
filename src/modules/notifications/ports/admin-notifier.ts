import type { PermissionKey } from "@/modules/identity/ports/team-directory";

// Public port of the notifications module (decision of 17 Dec 2026): a module tells the team about something that
// needs attention. The recipients are the active users whose role reads `permission`; a user never holds two unread
// notifications of the same kind about the same subject.
export type AdminNotificationRequest = {
  kind: string;
  permission: PermissionKey;
  // Identifier of the item concerned (a variant…): with `kind`, what makes a notification a duplicate.
  subjectKey: string;
  // Values of the displayed text, filled in the template of `kind` (messages files).
  data: Record<string, string | number>;
  // Admin screen of the item.
  href: string;
};

export interface AdminNotifier {
  notify(request: AdminNotificationRequest): Promise<void>;
}
