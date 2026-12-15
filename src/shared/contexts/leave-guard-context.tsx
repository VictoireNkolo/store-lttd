"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { internalNavigationTarget } from "./leave-guard-links";

type LeaveGuardValue = { setDirty: (key: string, dirty: boolean) => void };

const LeaveGuardContext = createContext<LeaveGuardValue | null>(null);

// Alert before leaving a modified form (docs/back-office/03 §3, BO-03.3): closing or reloading the tab, and every
// navigation inside the administration (menu, links, buttons that are links). Forms register through `useLeaveGuard`.
export function LeaveGuardProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const text = getMessages().adminShell.leave;
  const dirtyKeys = useRef(new Set<string>());
  const [target, setTarget] = useState<string | null>(null);

  const setDirty = useCallback((key: string, dirty: boolean) => {
    if (dirty) dirtyKeys.current.add(key);
    else dirtyKeys.current.delete(key);
  }, []);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (dirtyKeys.current.size === 0) return;
      event.preventDefault();
      // Some browsers still need a return value to show their own alert.
      event.returnValue = "";
    };
    const onClick = (event: MouseEvent) => {
      if (dirtyKeys.current.size === 0 || event.defaultPrevented) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement)) return;
      const href = internalNavigationTarget({
        href: link.href,
        target: link.target,
        download: link.hasAttribute("download"),
        modifiers: event.metaKey || event.ctrlKey || event.shiftKey || event.altKey,
        button: event.button,
        origin: window.location.origin,
        current: window.location.href,
      });
      if (href === null) return;
      event.preventDefault();
      event.stopPropagation();
      setTarget(href);
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  const value = useMemo(() => ({ setDirty }), [setDirty]);

  return (
    <LeaveGuardContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={target !== null}
        title={text.title}
        message={text.message}
        confirmLabel={text.leave}
        cancelLabel={text.stay}
        onCancel={() => setTarget(null)}
        onConfirm={() => {
          const href = target;
          dirtyKeys.current.clear();
          setTarget(null);
          if (href) router.push(href);
        }}
      />
    </LeaveGuardContext.Provider>
  );
}

// Declares that the calling form holds unsaved changes while `dirty` is true.
export function useLeaveGuard(dirty: boolean): void {
  const context = useContext(LeaveGuardContext);
  if (!context) throw new Error("useLeaveGuard must be used inside LeaveGuardProvider.");
  const key = useId();
  const { setDirty } = context;
  useEffect(() => {
    setDirty(key, dirty);
    return () => setDirty(key, false);
  }, [dirty, key, setDirty]);
}
