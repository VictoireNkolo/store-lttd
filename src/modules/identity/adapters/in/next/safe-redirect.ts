export const ADMIN_HOME = "/admin";

// Only a relative path inside /admin is accepted, to prevent open redirects (BO-01 §1).
export function safeAdminRedirect(next: string | null | undefined): string {
  if (!next) return ADMIN_HOME;
  if (!next.startsWith("/admin")) return ADMIN_HOME;
  if (next.startsWith("//") || next.includes("\\") || /[\u0000-\u001f]/.test(next)) return ADMIN_HOME;
  if (next !== "/admin" && !next.startsWith("/admin/") && !next.startsWith("/admin?")) return ADMIN_HOME;
  if (next.startsWith("/admin/connexion")) return ADMIN_HOME;
  return next;
}
