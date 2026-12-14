"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ShareSettings } from "../../application/share";

type ShareContextValue = { settings: ShareSettings; origin: string };

const ShareContext = createContext<ShareContextValue | null>(null);

// Share settings and public origin, read once by the storefront template: every share button builds its own
// links from them (FO-08 §1), so a change in the admin reaches all buttons without development (FO-08.2).
export function ShareProvider({ settings, origin, children }: ShareContextValue & { children: ReactNode }) {
  return <ShareContext.Provider value={{ settings, origin }}>{children}</ShareContext.Provider>;
}

export function useShareSettings(): ShareContextValue | null {
  return useContext(ShareContext);
}
