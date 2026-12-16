"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { pages } from "@/composition-root";
import { BULK_PAGE_ACTIONS } from "@/modules/content/application/page-admin";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { bulkOutcome, bulkRequestSchema, type BulkOutcome } from "@/shared/http/bulk-outcome";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { errorMessageCode } from "@/shared/http/error-message-code";
import { BULK_TRANSACTION_TIMEOUT_MS } from "@/shared/kernel/unit-of-work";
import { logger } from "@/shared/logging/logger";
import type { ActionState } from "@/shared/ui/action-form";
import { PAGES_REFRESH } from "../../../ports/refresh-targets";
import { contactSettingsFormSchema, createPageSchema, moduleOptionsFormSchema, pageIdSchema, restoreVersionSchema, savePageSchema } from "../page-schemas";

const text = () => getMessages().contentPages.admin.pages;
const SCREEN = "/admin/pages";
const invalid = (): ActionState => ({ error: getMessages().admin.common.invalid });

function failure(error: unknown): ActionState {
  if (error instanceof z.ZodError) return invalid();
  if (error instanceof DomainError) {
    const known = (text().errors as Record<string, string>)[errorMessageCode(error)];
    if (known) return { error: known };
  }
  logger.error({ err: error }, "page action failed");
  return { error: getMessages().admin.common.unexpected };
}

function refresh(slug?: string): void {
  for (const tag of PAGES_REFRESH.tags) revalidateTag(tag);
  for (const path of PAGES_REFRESH.paths) revalidatePath(path);
  if (slug) revalidatePath(`/${slug}`);
}

// Admin write path: session → permission → Zod → transaction (with the journal) → revalidate.
async function write(run: (admin: Parameters<Parameters<typeof pages.admin>[0]>[0], actor: { userId: string }) => Promise<void>, done: string): Promise<ActionState> {
  const actor = await requireAdminPermission("pages", "manage");
  try {
    await pages.admin((admin) => run(admin, actor));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: done };
}

// Publish, hide or delete the ticked pages (BO-03.2): the right is checked first, then each page goes through the rules of
// a single action (title, protected pages, journal) and the answer tells which ones were refused.
export async function bulkPagesAction(action: string, ids: string[]): Promise<BulkOutcome> {
  const actor = await requireAdminPermission("pages", "manage");
  const parsed = bulkRequestSchema(BULK_PAGE_ACTIONS).safeParse({ action, ids });
  if (!parsed.success) return { error: getMessages().admin.common.invalid };
  try {
    const result = await pages.admin((admin) => admin.bulk(actor, parsed.data.action, parsed.data.ids), { timeoutMs: BULK_TRANSACTION_TIMEOUT_MS });
    refresh();
    return bulkOutcome(parsed.data.action, result, getMessages().adminTools.pages.bulk);
  } catch (error) {
    logger.error({ err: error }, "page bulk action failed");
    return { error: getMessages().admin.common.unexpected };
  }
}

export async function createPageAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("pages", "manage");
  const parsed = createPageSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  let id: string;
  try {
    id = await pages.admin((admin) => admin.create(actor, parsed.data));
  } catch (error) {
    return failure(error);
  }
  refresh();
  redirect(`${SCREEN}/${id}`);
}

export async function savePageAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = savePageSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    await requireAdminPermission("pages", "manage");
    return invalid();
  }
  const { id, ...input } = parsed.data;
  return write((admin, actor) => admin.saveDraft(actor, id, input), text().done.saved);
}

export async function publishPageAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = pageIdSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  return write((admin, actor) => admin.publish(actor, parsed.data.id), text().done.published);
}

export async function unpublishPageAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = pageIdSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  return write((admin, actor) => admin.unpublish(actor, parsed.data.id), text().done.unpublished);
}

export async function restoreVersionAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = restoreVersionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  return write((admin, actor) => admin.restoreVersion(actor, parsed.data.id, parsed.data.versionId), text().done.restored);
}

export async function duplicatePageAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = pageIdSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  return write(async (admin, actor) => void (await admin.duplicate(actor, parsed.data.id)), text().done.duplicated);
}

export async function deletePageAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = pageIdSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  return write((admin, actor) => admin.remove(actor, parsed.data.id), text().done.deleted);
}

export async function saveContactSettingsAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = contactSettingsFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    await requireAdminPermission("pages", "manage");
    return invalid();
  }
  const result = await write((admin, actor) => admin.saveContactSettings(actor, parsed.data), text().done.settingsSaved);
  if (result.ok) refresh("contact");
  return result;
}

export async function saveModuleOptionsAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = moduleOptionsFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    await requireAdminPermission("pages", "manage");
    return invalid();
  }
  const { slug, ...options } = parsed.data;
  const result = await write((admin, actor) => admin.saveModuleOptions(actor, slug, options), text().done.settingsSaved);
  if (result.ok) refresh(slug);
  return result;
}
