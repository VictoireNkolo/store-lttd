import { cn } from "./cn";

export type StatusTone = "success" | "neutral" | "danger" | "outline" | "primary";

const TONES: Record<StatusTone, string> = {
  success: "bg-success text-on-success",
  neutral: "bg-surface-2 text-muted",
  danger: "bg-danger text-on-danger",
  outline: "border border-border text-text",
  primary: "bg-primary text-on-primary",
};

// Always a text label: the status is never conveyed by color alone (WCAG, docs/commun/05 §4).
export function StatusBadge({ tone, children }: { tone: StatusTone; children: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-pill px-2 py-1 font-heading text-caption font-bold uppercase tracking-wider", TONES[tone])}>
      {children}
    </span>
  );
}

export const PUBLICATION_TONES: Record<"draft" | "published" | "hidden" | "archived", StatusTone> = {
  draft: "neutral",
  published: "success",
  hidden: "outline",
  archived: "neutral",
};
