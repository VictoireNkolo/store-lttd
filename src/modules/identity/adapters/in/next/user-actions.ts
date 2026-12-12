"use server";

import { revalidatePath } from "next/cache";
import { identityAdmin } from "@/composition-root";
import { getMessages } from "@/shared/i18n/messages";
import { readRequestContext } from "@/shared/http/request-context";
import { DomainError } from "@/shared/kernel/errors";
import { logger } from "@/shared/logging/logger";
import type { ActionState } from "@/shared/ui/action-form";
import type { UserAdminActor } from "../../../application/user-admin";
import {
  createRoleSchema,
  createUserSchema,
  parsePermissionsForm,
  roleIdSchema,
  updateUserSchema,
  userIdSchema,
  userStatusSchema,
} from "../user-schemas";
import { requireAdminPermission } from "./admin-guard";

const SCREEN = "/admin/utilisateurs";

const text = () => getMessages().admin.users;

function failure(error: unknown): ActionState {
  if (error instanceof DomainError && error.code in text().errors) return { error: text().errors[error.code as keyof ReturnType<typeof text>["errors"]] };
  logger.error({ err: error }, "user administration action failed");
  return { error: getMessages().admin.common.unexpected };
}

// Session → permission → validation, shared by every action of the screen (BO-02 §3).
async function authorize(): Promise<{ actor: UserAdminActor; ip: string | null }> {
  const admin = await requireAdminPermission("users", "manage");
  const { ip } = await readRequestContext();
  return { actor: { userId: admin.userId, roleCode: admin.roleCode }, ip };
}

const invalid = (): ActionState => ({ error: getMessages().admin.common.invalid });

export async function createUserAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const { actor, ip } = await authorize();
  const parsed = createUserSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();

  let deliveryFailure: unknown;
  try {
    ({ deliveryFailure } = await identityAdmin.inviteUser.execute({ actor, ip, ...parsed.data }));
  } catch (error) {
    return failure(error);
  }
  revalidatePath(SCREEN);
  if (deliveryFailure) {
    logger.error({ err: deliveryFailure }, "activation e-mail could not be sent");
    return { error: text().createdWithoutEmail };
  }
  return { ok: text().created };
}

export async function updateUserAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const { actor, ip } = await authorize();
  const parsed = updateUserSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();

  try {
    await identityAdmin.updateUser.execute({ actor, ip, ...parsed.data });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(SCREEN);
  return { ok: text().saved };
}

export async function setUserStatusAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const { actor, ip } = await authorize();
  const parsed = userStatusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();

  try {
    const useCase = parsed.data.status === "disabled" ? identityAdmin.deactivateUser : identityAdmin.reactivateUser;
    await useCase.execute({ actor, ip, userId: parsed.data.userId });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(SCREEN);
  return { ok: parsed.data.status === "disabled" ? text().deactivated : text().reactivated };
}

export async function sendResetLinkAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const { actor, ip } = await authorize();
  const parsed = userIdSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();

  try {
    await identityAdmin.sendResetLink.execute({ actor, ip, userId: parsed.data.userId });
  } catch (error) {
    return failure(error);
  }
  return { ok: text().resetLinkSent };
}

export async function saveRolePermissionsAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const { actor, ip } = await authorize();
  const parsed = roleIdSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();

  try {
    await identityAdmin.saveRolePermissions.execute({ actor, ip, roleId: parsed.data.roleId, permissions: parsePermissionsForm(formData) });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(SCREEN);
  return { ok: text().roles.saved };
}

export async function createRoleAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const { actor, ip } = await authorize();
  const parsed = createRoleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid();

  try {
    await identityAdmin.createRole.execute({ actor, ip, name: parsed.data.name, permissions: parsePermissionsForm(formData) });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(SCREEN);
  return { ok: text().roles.created };
}
