"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { onHistoryMove, shouldArm } from "./back-guard";
import { internalNavigationTarget } from "./leave-guard-links";

type LeaveGuardValue = { setDirty: (key: string, dirty: boolean) => void };

const LeaveGuardContext = createContext<LeaveGuardValue | null>(null);

// What the person asked for when the alert opened: a link of the administration, or the Back button of the browser.
type Departure = { kind: "link"; href: string } | { kind: "back" };

// Alert before leaving a modified form (docs/back-office/03 §3, BO-03.3): closing or reloading the tab, every
// navigation inside the administration (menu, links, buttons that are links) and the Back button of the browser.
// Forms register through `useLeaveGuard`.
export function LeaveGuardProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const text = getMessages().adminShell.leave;
  const dirtyKeys = useRef(new Set<string>());
  const [departure, setDeparture] = useState<Departure | null>(null);
  // A spare history entry of the same address is on top of the history (see `back-guard.ts`).
  const armed = useRef(false);

  const arm = useCallback(() => {
    window.history.pushState(window.history.state, "", window.location.href);
    armed.current = true;
  }, []);

  const setDirty = useCallback(
    (key: string, dirty: boolean) => {
      if (dirty) dirtyKeys.current.add(key);
      else dirtyKeys.current.delete(key);
      if (shouldArm({ dirty: dirtyKeys.current.size > 0, armed: armed.current })) arm();
    },
    [arm],
  );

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
      setDeparture({ kind: "link", href });
    };
    // The Back button: the spare entry was just removed, so the page is still there; ask before really going back.
    const onPopState = () => {
      const move = onHistoryMove({ dirty: dirtyKeys.current.size > 0, armed: armed.current });
      if (move === "ignore") return;
      armed.current = false;
      if (move === "skip") window.history.back();
      else setDeparture({ kind: "back" });
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  const value = useMemo(() => ({ setDirty }), [setDirty]);

  return (
    <LeaveGuardContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={departure !== null}
        title={text.title}
        message={text.message}
        confirmLabel={text.leave}
        cancelLabel={text.stay}
        onCancel={() => {
          // Staying after Back: put the spare entry back, so that the next Back asks again.
          if (departure?.kind === "back" && dirtyKeys.current.size > 0) arm();
          setDeparture(null);
        }}
        onConfirm={() => {
          const leaving = departure;
          dirtyKeys.current.clear();
          setDeparture(null);
          if (leaving?.kind === "link") router.push(leaving.href);
          else if (leaving?.kind === "back") window.history.back();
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
