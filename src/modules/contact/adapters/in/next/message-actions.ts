"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { contact } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { logger } from "@/shared/logging/logger";
import type { ActionState } from "@/shared/ui/action-form";

const idSchema = z.object({ id: z.string().min(1) });

type Text = ReturnType<typeof text>;
const text = () => getMessages().contentPages.admin.messages;

function failure(error: unknown): ActionState {
  if (error instanceof DomainError && error.code in text().errors) return { error: text().errors[error.code as keyof Text["errors"]] };
  logger.error({ err: error }, "contact message action failed");
  return { error: getMessages().admin.common.unexpected };
}

// BO-02: every write checks the permission again on the server (ED has no access to the messages).
async function run(formData: FormData, work: (admin: Parameters<Parameters<typeof contact.admin>[0]>[0], actor: { userId: string }, id: string) => Promise<void>, done: string): Promise<ActionState> {
  const actor = await requireAdminPermission("messages", "manage");
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  try {
    await contact.admin((admin) => work(admin, actor, parsed.data.id));
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin/messages");
  return { ok: done };
}

export async function markMessageHandledAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  return run(formData, async (admin, actor, id) => void (await admin.markHandled(actor, id)), text().done.handled);
}

export async function archiveMessageAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  return run(formData, async (admin, actor, id) => void (await admin.archive(actor, id)), text().done.archived);
}

export async function deleteMessageAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  return run(formData, (admin, actor, id) => admin.remove(actor, id), text().done.deleted);
}
