"use client";

import { X } from "lucide-react";
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLeaveGuard } from "@/shared/contexts/leave-guard-context";
import { getMessages } from "@/shared/i18n/messages";
import { ConfirmDialog } from "./confirm-dialog";
import { useDialog } from "./use-dialog";

type EditDrawerProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  // Buttons of the footer (cancel, save, publish): one primary action only.
  footer?: ReactNode;
};

const DrawerContext = createContext<{ closeNow: () => void } | null>(null);

// Closes the drawer that holds the calling form once an action succeeded (no alert: the changes are saved).
export function useCloseDrawerOnSuccess(state: { ok?: string }): void {
  const drawer = useContext(DrawerContext);
  useEffect(() => {
    if (state.ok) drawer?.closeNow();
  }, [state, drawer]);
}

// Side drawer for the simple items of the administration (docs/back-office/03 §3): full width on mobile, comes in
// from the right, traps the focus, closes on Escape and gives the focus back to the control that opened it.
// Closing a modified form asks for confirmation (BO-03.3).
export function EditDrawer({ open, title, onClose, children, footer }: EditDrawerProps) {
  if (!open) return null;
  return (
    <DrawerContent title={title} onClose={onClose} footer={footer}>
      {children}
    </DrawerContent>
  );
}

function DrawerContent({ title, onClose, children, footer }: Omit<EditDrawerProps, "open">) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  const leave = getMessages().adminShell.leave;
  // Read at the first render, before the focus moves into the drawer: that is where the focus returns.
  const opener = useRef<Element | null>(typeof document === "undefined" ? null : document.activeElement);
  const listContainer = useRef<Element | null>(opener.current?.closest("ul, ol, table, main") ?? null);
  useLeaveGuard(dirty);

  // The control that opened the drawer may be gone (the item was deleted or moved): the focus then falls back on its
  // list, never on the page body.
  function closeNow() {
    onClose();
    if (opener.current instanceof HTMLElement && opener.current.isConnected) opener.current.focus();
    else if (listContainer.current instanceof HTMLElement && listContainer.current.isConnected) {
      listContainer.current.tabIndex = -1;
      listContainer.current.focus();
    }
  }

  function requestClose() {
    if (dirty) setAsking(true);
    else closeNow();
  }

  useDialog(panel, requestClose, { active: !asking });

  return (
    <DrawerContext.Provider value={{ closeNow }}>
      <div className="fixed inset-0 z-50 flex justify-end">
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={requestClose} className="fade-in absolute inset-0 bg-ltdd-noir/70" />
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          onInput={() => setDirty(true)}
          onChange={() => setDirty(true)}
          className="slide-in-right relative flex size-full flex-col border-l border-border bg-surface shadow-3 md:max-w-xl"
        >
          <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
            <h2 id={titleId} className="font-heading text-h4 font-extrabold">
              {title}
            </h2>
            <button type="button" onClick={requestClose} aria-label={getMessages().adminShell.drawer.close} className="grid size-11 place-items-center rounded-m text-muted hover:bg-surface-2 hover:text-text">
              <X size={20} strokeWidth={2} aria-hidden="true" />
            </button>
          </header>
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer ? <footer className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-3">{footer}</footer> : null}
        </div>
        <ConfirmDialog
          open={asking}
          title={leave.title}
          message={leave.message}
          confirmLabel={leave.leave}
          cancelLabel={leave.stay}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            setDirty(false);
            closeNow();
          }}
        />
      </div>
    </DrawerContext.Provider>
  );
}
