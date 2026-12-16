"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { rewards } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { bulkOutcome, bulkRequestSchema, type BulkOutcome } from "@/shared/http/bulk-outcome";
import { BULK_PUBLICATION_ACTIONS } from "@/shared/kernel/bulk";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { errorMessageCode } from "@/shared/http/error-message-code";
import { logger } from "@/shared/logging/logger";
import type { ActionState } from "@/shared/ui/action-form";
import { REQUIRED_FIELDS } from "../../../application/award";
import { AwardIncomplete, AwardInvalid } from "../../../application/award-errors";
import { REWARDS_REFRESH } from "../../../ports/refresh-targets";
import { awardFormSchema, awardListFields, categoryFormSchema, idSchema, moveSchema } from "../award-schemas";

const text = () => getMessages().contentPages.admin.rewards;
const invalid = (): ActionState => ({ error: getMessages().admin.common.invalid });

function failure(error: unknown): ActionState {
  if (error instanceof z.ZodError) return invalid();
  if (error instanceof AwardIncomplete) {
    const labels = text().missing;
    return { error: text().errors.AWARD_INCOMPLETE.replace("{fields}", REQUIRED_FIELDS.filter((field) => error.missing.includes(field)).map((field) => labels[field]).join(", ")) };
  }
  if (error instanceof DomainError) {
    const known = (text().errors as Record<string, string>)[errorMessageCode(error)];
    if (known) return { error: known.replace("{count}", String((error as { count?: number }).count ?? "")).replace("{trashed}", String((error as { trashed?: number }).trashed ?? "")) };
  }
  logger.error({ err: error }, "award action failed");
  return { error: getMessages().admin.common.unexpected };
}

function refresh(): void {
  for (const tag of REWARDS_REFRESH.tags) revalidateTag(tag);
  for (const path of REWARDS_REFRESH.paths) revalidatePath(path);
}

// Admin write path: session → permission → Zod → transaction (with the journal) → revalidate.
export async function saveAwardAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("rewards", "manage");
  const parsed = awardFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  const { id, ...input } = parsed.data;
  try {
    await rewards.admin((admin) => admin.save(actor, id || null, { ...input, presentation: input.presentation as never, ...awardListFields(formData) }));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().done.saved };
}

export async function deleteAwardAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("rewards", "manage");
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  try {
    await rewards.admin((admin) => admin.remove(actor, parsed.data.id));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().done.deleted };
}

export async function moveAwardAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("rewards", "manage");
  const parsed = moveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  try {
    await rewards.admin((admin) => admin.move(actor, parsed.data.id, parsed.data.direction));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().done.moved };
}

export async function saveAwardCategoryAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("rewards", "manage");
  const parsed = categoryFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  try {
    await rewards.admin((admin) => admin.saveCategory(actor, parsed.data.id || null, { name: parsed.data.name, status: parsed.data.status }));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().done.categorySaved };
}

export async function deleteAwardCategoryAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("rewards", "manage");
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  try {
    await rewards.admin((admin) => admin.removeCategory(actor, parsed.data.id));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().done.categoryDeleted };
}

// Publish, hide or delete the ticked rewards (BO-03.2): the right is checked first, then each one goes through the rules of a
// single action (checks of the form, journal) and the answer tells which ones were refused and why.
export async function bulkAwardsAction(action: string, ids: string[]): Promise<BulkOutcome> {
  const actor = await requireAdminPermission("rewards", "manage");
  const parsed = bulkRequestSchema(BULK_PUBLICATION_ACTIONS).safeParse({ action, ids });
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  try {
    const result = await rewards.admin((admin) => admin.bulk(actor, parsed.data.action, parsed.data.ids));
    refresh();
    return bulkOutcome(parsed.data.action, result, getMessages().adminTools.rewards.bulk);
  } catch (error) {
    logger.error({ err: error }, "rewards bulk action failed");
    return { error: getMessages().admin.common.unexpected };
  }
}

// New order of the page, from first to last, saved right away (BO-03.2). A list that does not name every item once is
// refused: it changed meanwhile.
export async function reorderAwardsAction(orderedIds: string[]): Promise<ActionState> {
  const actor = await requireAdminPermission("rewards", "manage");
  const parsed = z.array(z.string().min(1).max(64)).min(1).max(500).safeParse(orderedIds);
  if (!parsed.success) return invalid();
  try {
    await rewards.admin((admin) => admin.reorder(actor, parsed.data));
  } catch (error) {
    if (error instanceof AwardInvalid && error.field === "order") return { error: getMessages().adminTools.reorder.stale };
    return failure(error);
  }
  refresh();
  return { ok: getMessages().adminShell.reorder.saved };
}
