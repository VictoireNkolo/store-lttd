// Test accounts of the E2E database only; one set per project so that all projects can run in parallel.
// The `serial-*` projects run after the others: they own the specs that change global state (maintenance mode, WhatsApp number…).
export const E2E_PROJECTS = ["mobile-390", "desktop-1440", "serial-390", "serial-1440"] as const;
export type E2eProject = (typeof E2E_PROJECTS)[number];
export type E2eAccount = "admin" | "orders" | "locked" | "first" | "reset" | "editor" | "shop";

export const E2E_PASSWORD = "e2eTamtam2026";

export function e2eEmail(account: E2eAccount, project: string): string {
  return `e2e-${account}-${project}@ltdd.test`;
}
