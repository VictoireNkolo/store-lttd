"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { forbidden } from "next/navigation";
import { audit, seo, settings } from "@/composition-root";
import { isSuperAdminActor, requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { readRequestContext } from "@/shared/http/request-context";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { errorMessageCode } from "@/shared/http/error-message-code";
import { logger } from "@/shared/logging/logger";
import type { ActionState } from "@/shared/ui/action-form";
import { addRedirectSchema, deleteRedirectSchema, seoSettingsSchema } from "../seo-schemas";

const SCREEN = "/admin/parametres";

const text = () => getMessages().seo.admin;

// Pages and the sitemap read the metadata at each request; the tag also covers any cached read added later.
function refreshPublicSite(): void {
  revalidateTag("seo");
  revalidateTag("settings");
  revalidatePath(SCREEN);
  revalidatePath("/admin/referencement");
}

function failure(error: unknown): ActionState {
  const errors = text().errors as Record<string, string>;
  const field = (error as { field?: string }).field ?? "";
  const label = (text().fields as Record<string, string>)[field] ?? field;
  if (error instanceof DomainError && errorMessageCode(error) in errors) return { error: (errors[errorMessageCode(error)] ?? "").replace("{field}", label) };
  logger.error({ err: error }, "seo action failed");
  return { error: getMessages().admin.common.unexpected };
}

export async function saveSeoSettingsAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("seo", "manage");
  const values = seoSettingsSchema.safeParse(Object.fromEntries(formData));
  if (!values.success) return { error: getMessages().admin.common.invalid };

  try {
    await settings.save({ userId: actor.userId, isSuperAdmin: isSuperAdminActor(actor) }, "seo", values.data);
  } catch (error) {
    return failure(error);
  }
  refreshPublicSite();
  return { ok: text().saved };
}

export async function addRedirectAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("seo", "manage");
  const input = addRedirectSchema.safeParse(Object.fromEntries(formData));
  if (!input.success) return { error: getMessages().admin.common.invalid };

  try {
    await seo.redirectAdmin((admin) => admin.create({ userId: actor.userId }, input.data));
  } catch (error) {
    return failure(error);
  }
  refreshPublicSite();
  return { ok: text().redirects.added };
}

// Deleting a redirect is for the Super administrator (docs/back-office/07 §6); the attempt of another role is journaled.
export async function deleteRedirectAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("seo", "manage");
  if (!isSuperAdminActor(actor)) {
    const { ip, userAgent } = await readRequestContext();
    await audit.log.record({ userId: actor.userId, action: "access.denied", module: "seo", after: { level: "delete", reason: "super-admin-only" }, ip: ip ?? undefined, userAgent: userAgent ?? undefined });
    forbidden();
  }
  const input = deleteRedirectSchema.safeParse(Object.fromEntries(formData));
  if (!input.success) return { error: getMessages().admin.common.invalid };

  try {
    await seo.redirectAdmin((admin) => admin.delete({ userId: actor.userId }, input.data.id));
  } catch (error) {
    return failure(error);
  }
  refreshPublicSite();
  return { ok: text().redirects.deleted };
}
