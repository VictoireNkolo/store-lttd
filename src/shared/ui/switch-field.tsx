import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "./cn";

type SwitchFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "role"> & { label: ReactNode; hint?: string };

// On/off toggle of the charter: a native checkbox exposed as a switch, so keyboard (Space), form submission and
// `defaultChecked` work as for a checkbox. The state is never carried by color alone: the knob moves.
export function SwitchField({ label, hint, className, id, ...props }: SwitchFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <label className={cn("inline-flex min-h-11 cursor-pointer items-center gap-3 text-small", className)}>
      <input id={inputId} type="checkbox" role="switch" aria-describedby={hint ? `${inputId}-hint` : undefined} className="peer sr-only" {...props} />
      <span
        aria-hidden="true"
        className="relative h-7 w-12 shrink-0 rounded-pill border border-border bg-surface-2 transition-colors duration-200 after:absolute after:left-1 after:top-1 after:size-5 after:rounded-pill after:bg-muted after:transition-transform after:duration-200 peer-checked:border-primary peer-checked:bg-primary peer-checked:after:translate-x-5 peer-checked:after:bg-on-primary peer-focus-visible:shadow-focus peer-disabled:opacity-50"
      />
      <span className="flex flex-col">
        <span>{label}</span>
        {hint ? (
          <span id={`${inputId}-hint`} className="text-caption text-muted">
            {hint}
          </span>
        ) : null}
      </span>
    </label>
  );
}
