"use server";

import { redirect } from "next/navigation";
import { identity, identityAdmin } from "@/composition-root";
import { getMessages } from "@/shared/i18n/messages";
import { readRequestContext } from "@/shared/http/request-context";
import { logger } from "@/shared/logging/logger";
import { InvalidCredentials, InvalidResetToken, SamePassword, TooManyAttempts, WrongCurrentPassword } from "../../../application/auth-errors";
import { WeakPassword } from "../../../application/password-policy";
import { changePasswordSchema, forgotPasswordSchema, loginSchema, resetPasswordSchema } from "../auth-schemas";
import { CHANGE_PASSWORD_PATH, LOGIN_PATH, requireAdminActor } from "./admin-guard";
import { safeAdminRedirect } from "./safe-redirect";
import { clearSessionToken, readSessionToken, writeSessionToken } from "./session-cookie";

export type FormState = { error?: string; done?: boolean; email?: string };

const text = () => getMessages().admin.auth;

const weakPasswordMessage = (error: WeakPassword) =>
  error.violations.includes("tooCommon") ? text().commonPassword : text().weakPassword;

export async function logInAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  const email = String(formData.get("email") ?? "").slice(0, 254);
  if (!parsed.success) return { error: text().login.missingFields, email };

  const { ip, userAgent } = await readRequestContext();
  let mustChangePassword: boolean;
  try {
    const result = await identity.logIn.execute({ email: parsed.data.email, password: parsed.data.password, ip, userAgent });
    await writeSessionToken(result.sessionToken);
    mustChangePassword = result.mustChangePassword;
  } catch (error) {
    if (error instanceof InvalidCredentials) return { error: text().login.invalid, email };
    if (error instanceof TooManyAttempts) return { error: text().login.tooMany, email };
    logger.error({ err: error }, "admin login failed unexpectedly");
    return { error: text().unexpected };
  }

  redirect(mustChangePassword ? CHANGE_PASSWORD_PATH : safeAdminRedirect(parsed.data.next));
}

export async function logOutAction(): Promise<void> {
  const sessionToken = await readSessionToken();
  const actor = await identity.resolveSession.execute(sessionToken);
  const { ip } = await readRequestContext();
  await identity.logOut.execute({ sessionToken, userId: actor?.userId ?? null, ip });
  await clearSessionToken();
  redirect(`${LOGIN_PATH}?deconnecte=1`);
}

export async function keepSessionAliveAction(): Promise<boolean> {
  return (await identity.resolveSession.execute(await readSessionToken())) !== null;
}

export async function requestPasswordResetAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(formData));
  if (parsed.success && parsed.data.email) {
    const { ip } = await readRequestContext();
    try {
      await identity.requestPasswordReset.execute({ email: parsed.data.email, ip });
    } catch (error) {
      logger.error({ err: error }, "password reset request failed");
    }
  }
  return { done: true };
}

export async function resetPasswordAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: text().reset.invalidLink };
  if (parsed.data.newPassword !== parsed.data.confirmation) return { error: text().mismatch };

  const { ip } = await readRequestContext();
  try {
    await identity.resetPassword.execute({ token: parsed.data.token, newPassword: parsed.data.newPassword, ip });
  } catch (error) {
    if (error instanceof InvalidResetToken) return { error: text().reset.invalidLink };
    if (error instanceof WeakPassword) return { error: weakPasswordMessage(error) };
    logger.error({ err: error }, "password reset failed");
    return { error: text().unexpected };
  }

  redirect(`${LOGIN_PATH}?reinitialise=1`);
}

export async function activateAccountAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: getMessages().admin.users.activate.invalidLink };
  if (parsed.data.newPassword !== parsed.data.confirmation) return { error: text().mismatch };

  const { ip } = await readRequestContext();
  try {
    await identityAdmin.activateAccount.execute({ token: parsed.data.token, newPassword: parsed.data.newPassword, ip });
  } catch (error) {
    if (error instanceof InvalidResetToken) return { error: getMessages().admin.users.activate.invalidLink };
    if (error instanceof WeakPassword) return { error: weakPasswordMessage(error) };
    logger.error({ err: error }, "account activation failed");
    return { error: text().unexpected };
  }

  redirect(`${LOGIN_PATH}?active=1`);
}

export async function changeOwnPasswordAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireAdminActor({ allowPendingPasswordChange: true });
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: text().weakPassword };
  if (parsed.data.newPassword !== parsed.data.confirmation) return { error: text().mismatch };

  const sessionToken = await readSessionToken();
  if (!sessionToken) redirect(LOGIN_PATH);
  const { ip } = await readRequestContext();
  try {
    await identity.changeOwnPassword.execute({
      actor,
      sessionToken,
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
      ip,
    });
  } catch (error) {
    if (error instanceof WrongCurrentPassword) return { error: text().change.wrongCurrent };
    if (error instanceof SamePassword) return { error: text().change.same };
    if (error instanceof WeakPassword) return { error: weakPasswordMessage(error) };
    logger.error({ err: error }, "password change failed");
    return { error: text().unexpected };
  }

  redirect("/admin");
}
