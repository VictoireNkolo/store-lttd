import { cn } from "./cn";

export function TricolorBand({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("h-1.5 w-full bg-tricolore", className)} />;
}
