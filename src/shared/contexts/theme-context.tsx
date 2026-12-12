"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Theme } from "@/shared/theme/theme";

type ThemeContextValue = {
  theme: Theme;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

type ThemeProviderProps = { initialTheme: Theme; cookieName: string; children: ReactNode };

export function ThemeProvider({ initialTheme, cookieName, children }: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next: Theme = current === "dark" ? "light" : "dark";
      applyTheme(next, cookieName);
      return next;
    });
  }, [cookieName]);

  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider.");
  return context;
}

function applyTheme(theme: Theme, cookieName: string): void {
  if (theme === "light") document.documentElement.dataset.theme = "light";
  else delete document.documentElement.dataset.theme;
  document.cookie = `${cookieName}=${theme}; path=/; max-age=31536000; samesite=lax`;
  try {
    localStorage.setItem(cookieName, theme);
  } catch {
    // Storage may be unavailable (private mode): the cookie is enough.
  }
}
