import { cn } from "./cn";

type FormMessageProps = { tone: "error" | "success" | "info"; children: string };

const TONES = {
  error: "border-danger text-danger-text",
  success: "border-success text-success",
  info: "border-border text-muted",
} as const;

export function FormMessage({ tone, children }: FormMessageProps) {
  return (
    <p role={tone === "error" ? "alert" : "status"} className={cn("rounded-m border-l-4 bg-surface-2 px-3 py-2 text-small", TONES[tone])}>
      {children}
    </p>
  );
}
