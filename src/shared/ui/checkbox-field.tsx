import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

type CheckboxFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: ReactNode; type?: "checkbox" | "radio" };

export function CheckboxField({ label, className, type = "checkbox", ...props }: CheckboxFieldProps) {
  return (
    <label className={cn("inline-flex min-h-11 cursor-pointer items-center gap-2 text-small", className)}>
      <input type={type} className="size-5 accent-ltdd-jaune" {...props} />
      <span>{label}</span>
    </label>
  );
}
