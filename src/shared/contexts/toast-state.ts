export type ToastTone = "success" | "error" | "info";

export type Toast = { id: number; tone: ToastTone; message: string };

export const TOAST_DURATION_MS = 4000;
// Older toasts are dropped beyond this number so that a burst of actions never covers the screen.
export const MAX_VISIBLE_TOASTS = 4;

export type ToastAction = { type: "push"; toast: Toast } | { type: "dismiss"; id: number };

export function toastReducer(toasts: Toast[], action: ToastAction): Toast[] {
  if (action.type === "dismiss") return toasts.filter((toast) => toast.id !== action.id);
  // The same message twice in a row is shown once: a double click must not stack identical toasts.
  const last = toasts[toasts.length - 1];
  if (last && last.message === action.toast.message && last.tone === action.toast.tone) return [...toasts.slice(0, -1), action.toast];
  return [...toasts, action.toast].slice(-MAX_VISIBLE_TOASTS);
}
