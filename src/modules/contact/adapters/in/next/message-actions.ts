"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { contact } from "@/composition-root";
import { BULK_MESSAGE_ACTIONS } from "@/modules/contact/application/contact-message-admin";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { bulkOutcome, bulkRequestSchema, type BulkOutcome } from "@/shared/http/bulk-outcome";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { BULK_TRANSACTION_TIMEOUT_MS } from "@/shared/kernel/unit-of-work";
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

// Mark as handled or archive the ticked messages (BO-03.2): the right is checked first, then each message goes through the
// rules of a single action (allowed transition, journal) and the answer tells which ones were refused.
export async function bulkMessagesAction(action: string, ids: string[]): Promise<BulkOutcome> {
  const actor = await requireAdminPermission("messages", "manage");
  const parsed = bulkRequestSchema(BULK_MESSAGE_ACTIONS).safeParse({ action, ids });
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  try {
    const result = await contact.admin((admin) => admin.bulk(actor, parsed.data.action, parsed.data.ids), { timeoutMs: BULK_TRANSACTION_TIMEOUT_MS });
    revalidatePath("/admin/messages");
    return bulkOutcome(parsed.data.action, result, getMessages().adminTools.messages.bulk);
  } catch (error) {
    logger.error({ err: error }, "contact message bulk action failed");
    return { error: getMessages().admin.common.unexpected };
  }
}

export async function deleteMessageAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  return run(formData, (admin, actor, id) => admin.remove(actor, id), text().done.deleted);
}
