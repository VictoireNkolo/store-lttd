import { useId, type TextareaHTMLAttributes } from "react";
import { cn } from "./cn";
import { inputClasses } from "./text-field";

type TextAreaFieldProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string };

export function TextAreaField({ label, hint, className, id, rows = 3, ...props }: TextAreaFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={fieldId} className="font-heading text-caption font-bold uppercase tracking-widest text-muted">
        {label}
      </label>
      <textarea id={fieldId} rows={rows} aria-describedby={hint ? `${fieldId}-hint` : undefined} className={inputClasses} {...props} />
      {hint ? (
        <p id={`${fieldId}-hint`} className="text-small text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
