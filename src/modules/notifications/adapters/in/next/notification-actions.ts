"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { notifications } from "@/composition-root";
import { readablePermissions, requireAdminActor } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import type { ActionState } from "@/shared/ui/action-form";

const idSchema = z.object({ id: z.string().min(1).max(64) });
const ADMIN_PATH = /^\/admin(\/|$)/;

// A user only reads and marks his own notifications, of the modules his role reads now.
// Opening a notification marks it as read, then leads to its item.
export async function openNotificationAction(formData: FormData): Promise<void> {
  const actor = await requireAdminActor();
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  const href = parsed.success ? await notifications.inbox.markRead(actor.userId, readablePermissions(actor), parsed.data.id) : null;
  revalidatePath("/admin", "layout");
  redirect(href && ADMIN_PATH.test(href) ? href : "/admin");
}

export async function markAllNotificationsReadAction(_previous: ActionState, _formData: FormData): Promise<ActionState> {
  const actor = await requireAdminActor();
  await notifications.inbox.markAllRead(actor.userId, readablePermissions(actor));
  revalidatePath("/admin", "layout");
  return { ok: getMessages().adminShell.notifications.allRead };
}
