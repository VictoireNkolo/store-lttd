"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { forbidden } from "next/navigation";
import { z } from "zod";
import { audit, settings } from "@/composition-root";
import { isSuperAdminActor, requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { readRequestContext } from "@/shared/http/request-context";
import { DomainError } from "@/shared/kernel/errors";
import { errorMessageCode } from "@/shared/http/error-message-code";
import { logger } from "@/shared/logging/logger";
import type { ActionState } from "@/shared/ui/action-form";
import { InvalidSetting, SuperAdminRequired } from "../../../application/settings-errors";
import { integrationSchema, SETTINGS_SCHEMAS, settingsGroupSchema, storefrontOnlineSchema } from "../settings-schemas";

const SCREEN = "/admin/parametres";

const text = () => getMessages().admin.settings;

function fieldLabel(group: string | null, field: string): string {
  const labels = group ? (text().fields as Record<string, Record<string, string>>)[group] : undefined;
  return labels?.[field] ?? field;
}

function failure(error: unknown, group: string | null = null): ActionState {
  if (error instanceof InvalidSetting) return { error: text().errors.INVALID_SETTING.replace("{field}", fieldLabel(group, error.field)) };
  if (error instanceof DomainError && errorMessageCode(error) in text().errors) return { error: text().errors[errorMessageCode(error) as keyof ReturnType<typeof text>["errors"]] };
  logger.error({ err: error }, "settings action failed");
  return { error: getMessages().admin.common.unexpected };
}

// A group reserved to the Super administrator, reached by another role: journal the attempt, then 403.
async function denySuperAdminOnly(userId: string): Promise<never> {
  const { ip, userAgent } = await readRequestContext();
  await audit.log.record({
    userId,
    action: "access.denied",
    module: "settings",
    after: { level: "manage", reason: "super-admin-only" },
    ip: ip ?? undefined,
    userAgent: userAgent ?? undefined,
  });
  forbidden();
}

export async function saveSettingsAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("settings", "manage");
  const group = settingsGroupSchema.safeParse(formData.get("group"));
  if (!group.success) return { error: getMessages().admin.common.invalid };

  const values = SETTINGS_SCHEMAS[group.data].safeParse(Object.fromEntries(formData));
  if (!values.success) return { error: getMessages().admin.common.invalid };

  try {
    await settings.save({ userId: actor.userId, isSuperAdmin: isSuperAdminActor(actor) }, group.data, values.data);
  } catch (error) {
    if (error instanceof SuperAdminRequired) return denySuperAdminOnly(actor.userId);
    return failure(error, group.data);
  }

  revalidateTag("settings");
  revalidatePath(SCREEN);
  return { ok: text().saved };
}

export async function saveIntegrationAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("settings", "manage");
  const parsed = integrationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: getMessages().admin.common.invalid };

  try {
    await settings.saveIntegration({ userId: actor.userId, isSuperAdmin: isSuperAdminActor(actor) }, parsed.data);
  } catch (error) {
    if (error instanceof SuperAdminRequired) return denySuperAdminOnly(actor.userId);
    if (error instanceof z.ZodError) return { error: getMessages().admin.common.invalid };
    return failure(error);
  }

  revalidateTag("settings");
  revalidatePath(SCREEN);
  return { ok: text().saved };
}

// Quick "offline / online" button of the administration (decision of 17 Dec 2026): Super administrator only.
export async function setStorefrontOnlineAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireAdminPermission("settings", "manage");
  const parsed = storefrontOnlineSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: getMessages().admin.common.invalid };

  try {
    await settings.setStorefrontOnline({ userId: actor.userId, isSuperAdmin: isSuperAdminActor(actor) }, parsed.data.online);
  } catch (error) {
    if (error instanceof SuperAdminRequired) return denySuperAdminOnly(actor.userId);
    return failure(error, "maintenance");
  }

  revalidateTag("settings");
  revalidatePath("/admin", "layout");
  const done = getMessages().adminShell.storefrontSwitch;
  return { ok: parsed.data.online ? done.wentOnline : done.wentOffline };
}
