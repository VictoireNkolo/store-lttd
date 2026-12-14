import type { ButtonHTMLAttributes, Ref } from "react";
import { cn } from "./cn";

export type ButtonVariant = "primary" | "outline" | "ghost" | "danger" | "whatsapp";

// One primary (yellow) action per screen; green is reserved for WhatsApp (charter rules 2 and 3).
const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary hover:bg-ltdd-jaune-hover active:bg-ltdd-jaune-active",
  outline: "border border-border bg-transparent text-text hover:bg-surface-2",
  ghost: "bg-transparent text-muted hover:bg-surface-2 hover:text-text",
  danger: "bg-danger text-on-danger hover:opacity-90",
  whatsapp: "bg-whatsapp text-on-success hover:bg-ltdd-vert-hover",
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "md" | "sm";
  ref?: Ref<HTMLButtonElement>;
};

export function buttonClasses(variant: ButtonVariant = "primary", size: "md" | "sm" = "md", className?: string): string {
  return cn(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-m font-heading font-bold uppercase tracking-wider transition-colors duration-200 disabled:pointer-events-none disabled:opacity-50",
    size === "md" ? "px-4 py-2 text-small" : "px-3 py-1 text-caption",
    VARIANTS[variant],
    className,
  );
}

export function Button({ variant = "primary", size = "md", className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}
