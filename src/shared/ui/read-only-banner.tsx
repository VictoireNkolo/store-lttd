import { Eye } from "lucide-react";

// Shown when the role can read but not manage the module (BO-02 §3). Comfort only: the server refuses writes.
export function ReadOnlyBanner({ children }: { children: string }) {
  return (
    <p role="status" className="mb-5 flex items-center gap-2 rounded-m border border-border bg-surface-2 px-4 py-3 text-small text-muted">
      <Eye size={20} strokeWidth={2} aria-hidden="true" />
      {children}
    </p>
  );
}
