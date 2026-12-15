"use client";

import { X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "@/shared/ui/cn";
import { TOAST_DURATION_MS, toastReducer, type ToastTone } from "./toast-state";

type ToastContextValue = { notify: (message: string, tone?: ToastTone) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

const TONES: Record<ToastTone, string> = {
  success: "border-success",
  error: "border-danger",
  info: "border-border",
};

// Feedback of the administration (docs/back-office/03 §5): bottom right, 4 seconds, announced to screen readers.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, dispatch] = useReducer(toastReducer, []);
  const nextId = useRef(1);
  const notify = useCallback((message: string, tone: ToastTone = "success") => {
    const id = nextId.current++;
    dispatch({ type: "push", toast: { id, tone, message } });
    // Errors stay longer: they usually ask for a reaction.
    window.setTimeout(() => dispatch({ type: "dismiss", id }), tone === "error" ? TOAST_DURATION_MS * 2 : TOAST_DURATION_MS);
  }, []);

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Permanent live regions, filled with the messages: screen readers announce what is inserted. Top right, under the
          top bar, so that a toast never covers the footer of a drawer or the bulk actions bar. */}
      <div className="pointer-events-none fixed inset-x-4 top-20 z-50 flex flex-col items-end gap-2 md:inset-x-auto md:right-6" data-testid="toasts">
        <div aria-live="polite" className="flex w-full flex-col items-end gap-2">
          {toasts
            .filter((toast) => toast.tone !== "error")
            .map((toast) => (
              <ToastCard key={toast.id} role="status" toast={toast} onClose={() => dispatch({ type: "dismiss", id: toast.id })} />
            ))}
        </div>
        <div role="alert" className="flex w-full flex-col items-end gap-2">
          {toasts
            .filter((toast) => toast.tone === "error")
            .map((toast) => (
              <ToastCard key={toast.id} toast={toast} onClose={() => dispatch({ type: "dismiss", id: toast.id })} />
            ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider.");
  return context;
}

// Announces the success message of a Server Action as a toast; errors stay next to the form they concern.
export function useSuccessToast(state: { ok?: string }): void {
  const { notify } = useToast();
  useEffect(() => {
    if (state.ok) notify(state.ok, "success");
  }, [state, notify]);
}

function ToastCard({ toast, role, onClose }: { toast: { id: number; tone: ToastTone; message: string }; role?: "status"; onClose: () => void }) {
  const text = getMessages().adminShell.toast;
  return (
    <div role={role} className={cn("slide-in-right pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-m border-l-4 bg-surface-2 px-4 py-3 text-small shadow-3", TONES[toast.tone])}>
      <span className="min-w-0 flex-1 py-2">{toast.message}</span>
      <button type="button" aria-label={text.close} onClick={onClose} className="-my-2 -mr-3 grid size-11 shrink-0 place-items-center rounded-m text-muted hover:text-text">
        <X size={20} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}
