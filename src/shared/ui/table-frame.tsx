import type { ReactNode } from "react";

type TableFrameProps = { label: string; children: ReactNode };

// Scrolling frame of a table that is wider than the screen. A region that scrolls must be reachable and scrollable
// from the keyboard (WCAG 2.1.1): it takes the focus, shows it, and is named. `relative` keeps the hidden texts of the
// cells inside the frame, so they never widen the page.
export function TableFrame({ label, children }: TableFrameProps) {
  return (
    <div role="region" tabIndex={0} aria-label={label} className="relative overflow-x-auto rounded-m border border-border bg-surface focus-visible:shadow-focus focus-visible:outline-none">
      {children}
    </div>
  );
}
