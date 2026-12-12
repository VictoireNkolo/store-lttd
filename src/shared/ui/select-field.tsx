import { useId, type SelectHTMLAttributes } from "react";
import { cn } from "./cn";
import { inputClasses } from "./text-field";

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options: { value: string; label: string }[];
  placeholder?: string;
  error?: string;
  hint?: string;
};

export function SelectField({ label, options, placeholder, error, hint, className, id, required, ...props }: SelectFieldProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const describedBy = [hint ? `${selectId}-hint` : null, error ? `${selectId}-error` : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={selectId} className="font-heading text-caption font-bold uppercase tracking-widest text-muted">
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <select id={selectId} required={required} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className={inputClasses} {...props}>
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint ? (
        <p id={`${selectId}-hint`} className="text-small text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${selectId}-error`} className="text-small text-danger-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}
