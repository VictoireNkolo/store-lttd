"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { partners } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { bulkOutcome, bulkRequestSchema, type BulkOutcome } from "@/shared/http/bulk-outcome";
import { BULK_PUBLICATION_ACTIONS } from "@/shared/kernel/bulk";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { errorMessageCode } from "@/shared/http/error-message-code";
import { PartnerInvalid } from "@/modules/partners/application/partner-errors";
import { logger } from "@/shared/logging/logger";
import type { ActionState } from "@/shared/ui/action-form";
import type { PartnerAdmin } from "../../../application/partner-admin";
import { PARTNERS_REFRESH } from "../../../ports/refresh-targets";
import { categoryFormSchema, idSchema, partnerFormSchema, reorderSchema } from "../partner-schemas";

const text = () => getMessages().contentPages.admin.partners;
const invalid = (): ActionState => ({ error: getMessages().admin.common.invalid });

function failure(error: unknown): ActionState {
  if (error instanceof z.ZodError) return invalid();
  if (error instanceof DomainError) {
    const code = errorMessageCode(error);
    const known = (text().errors as Record<string, string>)[code];
    if (known) return { error: known.replace("{count}", String((error as { count?: number }).count ?? "")).replace("{trashed}", String((error as { trashed?: number }).trashed ?? "")) };
  }
  logger.error({ err: error }, "partner action failed");
  return { error: getMessages().admin.common.unexpected };
}

function refresh(): void {
  for (const tag of PARTNERS_REFRESH.tags) revalidateTag(tag);
  for (const path of PARTNERS_REFRESH.paths) revalidatePath(path);
}

// Admin write path: session → permission → Zod → transaction (with the journal) → revalidate.
async function write(formData: FormData, schema: z.ZodType, run: (admin: PartnerAdmin, actor: { userId: string }, values: never) => Promise<unknown>, done: string): Promise<ActionState> {
  const actor = await requireAdminPermission("partners", "manage");
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  try {
    await partners.admin((admin) => run(admin, actor, parsed.data as never));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: done };
}

export async function savePartnerAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  return write(formData, partnerFormSchema, (admin, actor, values: z.output<typeof partnerFormSchema>) => {
    const { id, ...input } = values;
    return admin.save(actor, id || null, input);
  }, text().done.saved);
}

export async function deletePartnerAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  return write(formData, idSchema, (admin, actor, values: z.output<typeof idSchema>) => admin.remove(actor, values.id), text().done.deleted);
}

export async function movePartnerAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  return write(formData, reorderSchema, (admin, actor, values: z.output<typeof reorderSchema>) => admin.move(actor, values.id, values.direction), text().done.moved);
}

export async function saveCategoryAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  return write(formData, categoryFormSchema, (admin, actor, values: z.output<typeof categoryFormSchema>) => admin.saveCategory(actor, values.id || null, { name: values.name, slug: values.slug }), text().done.categorySaved);
}

export async function deleteCategoryAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  return write(formData, idSchema, (admin, actor, values: z.output<typeof idSchema>) => admin.removeCategory(actor, values.id), text().done.categoryDeleted);
}

// Publish, hide or delete the ticked partners (BO-03.2): the right is checked first, then each one goes through the rules of a
// single action (checks of the form, journal) and the answer tells which ones were refused and why.
export async function bulkPartnersAction(action: string, ids: string[]): Promise<BulkOutcome> {
  const actor = await requireAdminPermission("partners", "manage");
  const parsed = bulkRequestSchema(BULK_PUBLICATION_ACTIONS).safeParse({ action, ids });
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  try {
    const result = await partners.admin((admin) => admin.bulk(actor, parsed.data.action, parsed.data.ids));
    refresh();
    return bulkOutcome(parsed.data.action, result, getMessages().adminTools.partners.bulk);
  } catch (error) {
    logger.error({ err: error }, "partners bulk action failed");
    return { error: getMessages().admin.common.unexpected };
  }
}

// New order of the page, from first to last, saved right away (BO-03.2). A list that does not name every item once is
// refused: it changed meanwhile.
export async function reorderPartnersAction(orderedIds: string[]): Promise<ActionState> {
  const actor = await requireAdminPermission("partners", "manage");
  const parsed = z.array(z.string().min(1).max(64)).min(1).max(500).safeParse(orderedIds);
  if (!parsed.success) return invalid();
  try {
    await partners.admin((admin) => admin.reorder(actor, parsed.data));
  } catch (error) {
    if (error instanceof PartnerInvalid && error.field === "order") return { error: getMessages().adminTools.reorder.stale };
    return failure(error);
  }
  refresh();
  return { ok: getMessages().adminShell.reorder.saved };
}
