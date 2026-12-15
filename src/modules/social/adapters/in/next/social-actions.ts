"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { social } from "@/composition-root";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { errorMessageCode } from "@/shared/http/error-message-code";
import { logger } from "@/shared/logging/logger";
import type { ActionState } from "@/shared/ui/action-form";
import type { SocialAdmin } from "../../../application/social-admin";
import { SOCIAL_CACHE_TAG } from "../../out/cached-published-social";
import { accountFormSchema, idSchema, markPublishedSchema, moveSchema, readPostForm, readShareSettingsForm } from "../social-schemas";

const text = () => getMessages().social.admin;
const invalid = (): ActionState => ({ error: getMessages().admin.common.invalid });

function failure(error: unknown): ActionState {
  if (error instanceof z.ZodError) return invalid();
  if (error instanceof DomainError) {
    const errors = text().errors as Record<string, string>;
    const field = (error as { field?: string }).field;
    const known = (field ? errors[`${error.code}:${field}`] : undefined) ?? errors[errorMessageCode(error)];
    if (known) return { error: known };
  }
  logger.error({ err: error }, "social action failed");
  return { error: getMessages().admin.common.unexpected };
}

function refresh(): void {
  revalidateTag(SOCIAL_CACHE_TAG);
  revalidatePath("/admin/reseaux");
}

// Admin write path: session → permission → Zod → transaction (with the journal) → revalidate.
async function write(permission: "socialAccounts" | "socialPosts", run: (admin: SocialAdmin, actor: { userId: string }) => Promise<unknown>, done: string): Promise<ActionState> {
  const actor = await requireAdminPermission(permission, "manage");
  try {
    await social.admin((admin) => run(admin, actor));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: done };
}

// The accounts belong to the Super administrator (socialAccounts); share settings and publications to socialPosts.
export async function saveAccountAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = accountFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    await requireAdminPermission("socialAccounts", "manage");
    return invalid();
  }
  const { id, ...input } = parsed.data;
  return write("socialAccounts", (admin, actor) => admin.saveAccount(actor, id, input), text().accounts.saved);
}

export async function moveAccountAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = moveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    await requireAdminPermission("socialAccounts", "manage");
    return invalid();
  }
  return write("socialAccounts", (admin, actor) => admin.moveAccount(actor, parsed.data.id, parsed.data.direction), text().accounts.moved);
}

export async function saveShareSettingsAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdminPermission("socialPosts", "manage");
  let settings;
  try {
    settings = readShareSettingsForm(formData);
  } catch (error) {
    return failure(error);
  }
  return write("socialPosts", (admin, actor) => admin.saveShareSettings(actor, settings), text().share.saved);
}

export async function savePostAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdminPermission("socialPosts", "manage");
  let form;
  try {
    form = readPostForm(formData);
  } catch (error) {
    return failure(error);
  }
  return write("socialPosts", (admin, actor) => admin.savePost(actor, form.id, form.input), text().publications.saved);
}

export async function markPublishedAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdminPermission("socialPosts", "manage");
  const parsed = markPublishedSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  return write("socialPosts", (admin, actor) => admin.markPublished(actor, parsed.data.id, parsed.data.network, parsed.data.url), text().publications.markedPublished);
}

export async function deletePostAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdminPermission("socialPosts", "manage");
  const parsed = idSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();
  return write("socialPosts", (admin, actor) => admin.removePost(actor, parsed.data.id), text().publications.deleted);
}
