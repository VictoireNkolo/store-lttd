"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { ambassadors } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { bulkOutcome, bulkRequestSchema, type BulkOutcome } from "@/shared/http/bulk-outcome";
import { BULK_PUBLICATION_ACTIONS } from "@/shared/kernel/bulk";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { errorMessageCode } from "@/shared/http/error-message-code";
import { AmbassadorInvalid } from "@/modules/ambassadors/application/ambassador-errors";
import { logger } from "@/shared/logging/logger";
import type { ActionState } from "@/shared/ui/action-form";
import { AMBASSADORS_REFRESH } from "../../../ports/refresh-targets";
import { ambassadorFormSchema, ambassadorListFields, idSchema, moveSchema } from "../ambassador-schemas";

const text = () => getMessages().contentPages.admin.ambassadors;
const invalid = (): ActionState => ({ error: getMessages().admin.common.invalid });

function failure(error: unknown): ActionState {
  if (error instanceof z.ZodError) return invalid();
  if (error instanceof DomainError) {
    const known = (text().errors as Record<string, string>)[errorMessageCode(error)];
    if (known) return { error: known };
  }
  logger.error({ err: error }, "ambassador action failed");
  return { error: getMessages().admin.common.unexpected };
}

function refresh(): void {
  for (const tag of AMBASSADORS_REFRESH.tags) revalidateTag(tag);
  for (const path of AMBASSADORS_REFRESH.paths) revalidatePath(path);
}

// Admin write path: session → permission → Zod → transaction (with the journal) → revalidate.
export async function saveAmbassadorAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("ambassadors", "manage");
  const parsed = ambassadorFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  const { id, ...input } = parsed.data;
  try {
    await ambassadors.admin((admin) => admin.save(actor, id || null, { ...input, ...ambassadorListFields(formData) }));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().done.saved };
}

export async function deleteAmbassadorAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("ambassadors", "manage");
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  try {
    await ambassadors.admin((admin) => admin.remove(actor, parsed.data.id));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().done.deleted };
}

export async function moveAmbassadorAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("ambassadors", "manage");
  const parsed = moveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  try {
    await ambassadors.admin((admin) => admin.move(actor, parsed.data.id, parsed.data.direction));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().done.moved };
}

// Publish, hide or delete the ticked ambassadors (BO-03.2): the right is checked first, then each one goes through the rules of a
// single action (checks of the form, journal) and the answer tells which ones were refused and why.
export async function bulkAmbassadorsAction(action: string, ids: string[]): Promise<BulkOutcome> {
  const actor = await requireAdminPermission("ambassadors", "manage");
  const parsed = bulkRequestSchema(BULK_PUBLICATION_ACTIONS).safeParse({ action, ids });
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  try {
    const result = await ambassadors.admin((admin) => admin.bulk(actor, parsed.data.action, parsed.data.ids));
    refresh();
    return bulkOutcome(parsed.data.action, result, getMessages().adminTools.ambassadors.bulk);
  } catch (error) {
    logger.error({ err: error }, "ambassadors bulk action failed");
    return { error: getMessages().admin.common.unexpected };
  }
}

// New order of the page, from first to last, saved right away (BO-03.2). A list that does not name every item once is
// refused: it changed meanwhile.
export async function reorderAmbassadorsAction(orderedIds: string[]): Promise<ActionState> {
  const actor = await requireAdminPermission("ambassadors", "manage");
  const parsed = z.array(z.string().min(1).max(64)).min(1).max(500).safeParse(orderedIds);
  if (!parsed.success) return invalid();
  try {
    await ambassadors.admin((admin) => admin.reorder(actor, parsed.data));
  } catch (error) {
    if (error instanceof AmbassadorInvalid && error.field === "order") return { error: getMessages().adminTools.reorder.stale };
    return failure(error);
  }
  refresh();
  return { ok: getMessages().adminShell.reorder.saved };
}
