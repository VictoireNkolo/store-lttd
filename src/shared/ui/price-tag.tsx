import { getMessages } from "@/shared/i18n/messages";
import { formatPrice, fcfa } from "@/shared/kernel/money";
import { cn } from "./cn";

// The price shown to the customer, exactly as the server computed it (CLAUDE.md rule 5): nothing is calculated here.
export type PriceTagValue = {
  referencePrice: number;
  displayPrice: number;
  discountPercent: number | null;
  campaignBadge: string | null;
  campaignEndsAt: string | null;
};

type PriceTagProps = { price: PriceTagValue; size?: "md" | "lg"; showEnd?: boolean; className?: string };

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Africa/Douala" });

export function PriceTag({ price, size = "md", showEnd = false, className }: PriceTagProps) {
  const text = getMessages().store.card;
  const discounted = price.displayPrice < price.referencePrice;
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-1", className)}>
      <span className={cn("font-heading font-black tabular-nums", size === "lg" ? "text-h3" : "text-body", discounted && "text-danger-text")}>{formatPrice(fcfa(price.displayPrice))}</span>
      {discounted ? (
        <>
          <s className="text-small text-muted" aria-label={`${text.wasPrice} ${formatPrice(fcfa(price.referencePrice))}`}>
            {formatPrice(fcfa(price.referencePrice))}
          </s>
          {price.campaignBadge ? <span className="rounded-pill bg-danger px-2 py-1 font-heading text-caption font-bold uppercase tracking-wider text-on-danger">{price.campaignBadge}</span> : null}
          {showEnd && price.campaignEndsAt ? <span className="text-small text-muted">{text.until.replace("{date}", dateFormat.format(new Date(price.campaignEndsAt)))}</span> : null}
        </>
      ) : null}
    </div>
  );
}
