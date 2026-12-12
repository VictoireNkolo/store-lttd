"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type ProductModalMode = "full" | "compact";

// One modal at a time. Other kinds (ambassador, lightbox) join this union when their screens exist.
export type ModalState = { kind: "product"; slug: string; mode: ProductModalMode };

type ModalContextValue = {
  current: ModalState | null;
  openProduct: (slug: string, mode: ProductModalMode) => void;
  // The page was loaded on the address of a product (shared link, search engine): the modal is already open.
  adoptDirectEntry: (slug: string) => void;
  setProductMode: (mode: ProductModalMode) => void;
  close: () => void;
};

const ModalContext = createContext<ModalContextValue | null>(null);

export const PRODUCT_PATH_PREFIX = "/store/produit/";
const CLOSED_DIRECT_ENTRY_PATH = "/store";

export function productPath(slug: string): string {
  return `${PRODUCT_PATH_PREFIX}${encodeURIComponent(slug)}`;
}

// The slug of a product address, or null for any other path.
export function productSlugFromPath(pathname: string): string | null {
  if (!pathname.startsWith(PRODUCT_PATH_PREFIX)) return null;
  const slug = pathname.slice(PRODUCT_PATH_PREFIX.length).split("/")[0] ?? "";
  try {
    return slug ? decodeURIComponent(slug) : null;
  } catch {
    return null;
  }
}

// Opening a modal pushes its address in the history: the browser Back button closes it and returns to the
// page underneath, with its filters and scroll position (FO-04 §1). The server also renders that address.
export function ModalProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [current, setCurrent] = useState<ModalState | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  // False when the modal is the page the visitor landed on: there is no page underneath to go back to.
  const pushed = useRef(false);

  const openProduct = useCallback((slug: string, mode: ProductModalMode) => {
    if (!productSlugFromPath(window.location.pathname)) opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    window.history.pushState(null, "", productPath(slug));
    pushed.current = true;
    setCurrent({ kind: "product", slug, mode });
  }, []);

  const adoptDirectEntry = useCallback((slug: string) => {
    pushed.current = false;
    setCurrent((state) => state ?? { kind: "product", slug, mode: "full" });
  }, []);

  const setProductMode = useCallback((mode: ProductModalMode) => {
    setCurrent((state) => (state ? { ...state, mode } : state));
  }, []);

  const close = useCallback(() => {
    if (pushed.current) {
      window.history.back();
      return;
    }
    setCurrent(null);
    router.replace(CLOSED_DIRECT_ENTRY_PATH);
  }, [router]);

  useEffect(() => {
    const onPopState = () => {
      const slug = productSlugFromPath(window.location.pathname);
      pushed.current = true;
      setCurrent((state) => {
        if (!slug) return null;
        return state?.slug === slug ? state : { kind: "product", slug, mode: "full" };
      });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // A link followed from inside the modal (series, ambassador) leaves the product address: the modal closes.
  const pathname = usePathname();
  useEffect(() => {
    if (!productSlugFromPath(pathname)) setCurrent(null);
  }, [pathname]);

  // Back to the element that opened the modal (WCAG focus management).
  useEffect(() => {
    if (current) {
      wasOpen.current = true;
      return;
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      // Unless the focus already moved on (the cart drawer opened right after).
      if (!document.activeElement || document.activeElement === document.body) opener.current?.focus();
    }
  }, [current]);

  const value = useMemo(() => ({ current, openProduct, adoptDirectEntry, setProductMode, close }), [current, openProduct, adoptDirectEntry, setProductMode, close]);
  return <ModalContext.Provider value={value}>{children}</ModalContext.Provider>;
}

export function useModal(): ModalContextValue {
  const context = useContext(ModalContext);
  if (!context) throw new Error("useModal must be used inside ModalProvider (storefront layout).");
  return context;
}
