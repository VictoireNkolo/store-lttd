"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { rewards } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { errorMessageCode } from "@/shared/http/error-message-code";
import { logger } from "@/shared/logging/logger";
import type { ActionState } from "@/shared/ui/action-form";
import { REQUIRED_FIELDS } from "../../../application/award";
import { AwardIncomplete } from "../../../application/award-errors";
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
