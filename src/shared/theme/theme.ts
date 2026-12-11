export type Theme = "dark" | "light";

export const THEME_COOKIE = "ltdd-theme";

export function parseTheme(value: string | undefined): Theme {
  return value === "light" ? "light" : "dark";
}
