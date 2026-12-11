import { formatPrice, type Fcfa } from "@/shared/kernel/money";
import { cn } from "./cn";

type PriceProps = {
  amount: Fcfa;
  className?: string;
};

export function Price({ amount, className }: PriceProps) {
  return <span className={cn("font-heading font-black tabular-nums", className)}>{formatPrice(amount)}</span>;
}
