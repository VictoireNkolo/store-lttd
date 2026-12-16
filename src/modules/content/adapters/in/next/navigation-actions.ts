"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { contentAdmin } from "@/composition-root";
import { isSuperAdminActor, requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { logger } from "@/shared/logging/logger";
import { creditSchema, directionSchema, footerTextsSchema, idSchema, menuEntrySchema } from "../navigation-schemas";

export type NavigationResult = { ok?: string; error?: string };

const text = () => getMessages().adminMenus;

function refresh(): void {
  revalidateTag("menus");
  revalidatePath("/admin/menus");
}

function failure(error: unknown): NavigationResult {
  if (error instanceof z.ZodError) return { error: getMessages().admin.common.invalid };
  if (error instanceof DomainError && error.code in text().errors) return { error: text().errors[error.code as keyof ReturnType<typeof text>["errors"]] };
  logger.error({ err: error }, "navigation action failed");
  return { error: getMessages().admin.common.unexpected };
}

export async function saveMenuEntryAction(_previous: NavigationResult, formData: FormData): Promise<NavigationResult> {
  const actor = await requireAdminPermission("menus", "manage");
  try {
    const rawId = formData.get("id");
    const id = typeof rawId === "string" && rawId !== "" ? idSchema.parse(rawId) : null;
    const input = menuEntrySchema.parse(Object.fromEntries(formData));
    await contentAdmin.navigationWrite((admin) => admin.saveEntry(actor, id, input));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().saved };
}

export async function deleteMenuEntryAction(_previous: NavigationResult, formData: FormData): Promise<NavigationResult> {
  const actor = await requireAdminPermission("menus", "manage");
  try {
    await contentAdmin.navigationWrite((admin) => admin.deleteEntry(actor, idSchema.parse(formData.get("id"))));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().deleted };
}

export async function moveMenuEntryAction(_previous: NavigationResult, formData: FormData): Promise<NavigationResult> {
  const actor = await requireAdminPermission("menus", "manage");
  try {
    await contentAdmin.navigationWrite((admin) => admin.moveEntry(actor, idSchema.parse(formData.get("id")), directionSchema.parse(formData.get("direction"))));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().moved };
}

// New order of the entries of one menu level, from first to last, saved right away (BO-03.2).
export async function reorderMenuEntriesAction(orderedIds: string[]): Promise<NavigationResult> {
  const actor = await requireAdminPermission("menus", "manage");
  try {
    await contentAdmin.navigationWrite((admin) => admin.reorderEntries(actor, z.array(idSchema).min(1).max(200).parse(orderedIds)));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: getMessages().adminShell.reorder.saved };
}

export async function saveFooterAction(_previous: NavigationResult, formData: FormData): Promise<NavigationResult> {
  const actor = await requireAdminPermission("menus", "manage");
  try {
    const input = footerTextsSchema.parse(Object.fromEntries(formData));
    await contentAdmin.navigationWrite((admin) => admin.saveFooterTexts(actor, input));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().saved };
}

// The credit belongs to the Super administrator only: the `credit` right and the role are both checked here.
export async function saveCreditAction(_previous: NavigationResult, formData: FormData): Promise<NavigationResult> {
  const actor = await requireAdminPermission("credit", "manage");
  if (!isSuperAdminActor(actor)) return { error: text().creditReadOnly };
  try {
    const input = creditSchema.parse(Object.fromEntries(formData));
    await contentAdmin.navigationWrite((admin) => admin.saveCredit(actor, input));
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: text().saved };
}
