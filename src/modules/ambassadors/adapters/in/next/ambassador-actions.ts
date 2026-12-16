"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { ambassadors } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { errorMessageCode } from "@/shared/http/error-message-code";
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
