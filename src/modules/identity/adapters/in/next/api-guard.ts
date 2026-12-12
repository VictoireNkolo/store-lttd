import "server-only";
import { audit } from "@/composition-root";
import { readRequestContext } from "@/shared/http/request-context";
import type { AdminActor } from "../../../application/admin-actor";
import { can, type AccessLevel, type PermissionKey } from "../../../application/permissions";
import { getAdminActor } from "./admin-guard";

export type AdminApiAccess = { actor: AdminActor; denied?: never } | { actor?: never; denied: "origin" | "unauthenticated" | "forbidden" };

// A cross-site form or script must not be able to write with the administrator's cookie: writes need a same-origin Origin header.
function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const allowed = new Set([request.headers.get("host"), new URL(process.env.APP_URL ?? "http://localhost:3000").host]);
    return allowed.has(new URL(origin).host);
  } catch {
    return false;
  }
}

// Route Handlers under /api used by the admin do the same checks as the admin pages and actions (BO-02 §3):
// session, permission, and a journal entry for every refusal. The caller turns `denied` into its own response.
export async function authorizeAdminApi(request: Request, key: PermissionKey, level: AccessLevel): Promise<AdminApiAccess> {
  if (level === "manage" && !isSameOrigin(request)) return { denied: "origin" };

  const actor = await getAdminActor();
  if (!actor) return { denied: "unauthenticated" };
  if (actor.mustChangePassword) return { denied: "forbidden" };
  if (!can(actor.permissions, key, level)) {
    const { ip, userAgent } = await readRequestContext();
    await audit.log.record({
      userId: actor.userId,
      action: "access.denied",
      module: key,
      after: { level, path: new URL(request.url).pathname },
      ip: ip ?? undefined,
      userAgent: userAgent ?? undefined,
    });
    return { denied: "forbidden" };
  }
  return { actor };
}
