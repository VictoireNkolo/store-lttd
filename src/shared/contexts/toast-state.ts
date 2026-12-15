export type ToastTone = "success" | "error" | "info";

export type Toast = { id: number; tone: ToastTone; message: string };

export const TOAST_DURATION_MS = 4000;
// Older toasts are dropped beyond this number so that a burst of actions never covers the screen.
export const MAX_VISIBLE_TOASTS = 4;

export type ToastAction = { type: "push"; toast: Toast } | { type: "dismiss"; id: number };

export function toastReducer(toasts: Toast[], action: ToastAction): Toast[] {
  if (action.type === "dismiss") return toasts.filter((toast) => toast.id !== action.id);
  // The same message is shown once: a repeated action replaces the older toast instead of stacking a copy.
  const others = toasts.filter((toast) => toast.message !== action.toast.message || toast.tone !== action.toast.tone);
  return [...others, action.toast].slice(-MAX_VISIBLE_TOASTS);
}
