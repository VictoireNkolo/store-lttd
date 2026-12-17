import "server-only";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";
import { audit, identity } from "@/composition-root";
import { readRequestContext, readRequestedPath } from "@/shared/http/request-context";
import type { AdminActor } from "../../../application/admin-actor";
import { can, isSuperAdminRole, PERMISSION_KEYS, type AccessLevel, type PermissionKey } from "../../../application/permissions";
import { readSessionToken } from "./session-cookie";

export const LOGIN_PATH = "/admin/connexion";
export const CHANGE_PASSWORD_PATH = "/admin/changer-mot-de-passe";

// One resolution per request, shared by the layout, the page and the actions.
export const getAdminActor = cache(async (): Promise<AdminActor | null> => identity.resolveSession.execute(await readSessionToken()));

export async function requireAdminActor(options: { allowPendingPasswordChange?: boolean } = {}): Promise<AdminActor> {
  const actor = await getAdminActor();
  if (!actor) {
    const requested = await readRequestedPath();
    const hadCookie = Boolean(await readSessionToken());
    const query = new URLSearchParams();
    if (requested) query.set("next", requested);
    if (hadCookie) query.set("expire", "1");
    redirect(`${LOGIN_PATH}${query.size > 0 ? `?${query}` : ""}`);
  }
  if (actor.mustChangePassword && !options.allowPendingPasswordChange) redirect(CHANGE_PASSWORD_PATH);
  return actor;
}

// Public to the other modules' admin actions, which must not import the identity application layer.
export function isSuperAdminActor(actor: AdminActor): boolean {
  return isSuperAdminRole(actor.roleCode);
}

// Checked on every admin page and every admin action (BO-02 §3): hiding a button is not enough.
export async function requireAdminPermission(key: PermissionKey, level: AccessLevel): Promise<AdminActor> {
  const actor = await requireAdminActor();
  if (!can(actor.permissions, key, level)) {
    const { ip, userAgent } = await readRequestContext();
    await audit.log.record({
      userId: actor.userId,
      action: "access.denied",
      module: key,
      after: { level, path: await readRequestedPath() },
      ip: ip ?? undefined,
      userAgent: userAgent ?? undefined,
    });
    forbidden();
  }
  return actor;
}

// The modules the actor's role reads now (the admin notifications of the other modules are filtered by them).
export function readablePermissions(actor: AdminActor): PermissionKey[] {
  return PERMISSION_KEYS.filter((key) => can(actor.permissions, key, "read"));
}
