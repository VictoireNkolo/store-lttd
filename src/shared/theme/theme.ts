export type Theme = "dark" | "light";

export const THEME_COOKIE = "ltdd-theme";
// The admin theme is remembered separately from the storefront (docs/back-office/03 §1).
export const ADMIN_THEME_COOKIE = "ltdd-admin-theme";

export function parseTheme(value: string | undefined): Theme {
  return value === "light" ? "light" : "dark";
}

export function themeCookieFor(pathname: string | null): string {
  return pathname?.startsWith("/admin") ? ADMIN_THEME_COOKIE : THEME_COOKIE;
}
