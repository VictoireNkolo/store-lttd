import { getMessages } from "@/shared/i18n/messages";
import { cn } from "@/shared/ui/cn";
import type { PublicSocialAccount } from "../../application/social";
import { NetworkIcon } from "./network-icon";

type SocialLinksProps = { accounts: PublicSocialAccount[]; className?: string };

// Icons of the brand accounts (FO-08 §5): footer, Contact, mobile menu. Only accounts that have an address come here.
// Links open in a new tab; the accessible name tells the network and that a new tab opens.
export function SocialLinks({ accounts, className }: SocialLinksProps) {
  if (accounts.length === 0) return null;
  const text = getMessages().social;
  return (
    <ul aria-label={text.storefront.linksLabel} className={cn("flex flex-wrap gap-1", className)}>
      {accounts.map((account) => (
        <li key={account.network}>
          <a
            href={account.url}
            target="_blank"
            rel="noopener noreferrer"
            data-network={account.network}
            aria-label={`${text.storefront.followOn.replace("{network}", text.networks[account.network])} ${text.storefront.newTab}`}
            className="grid size-11 place-items-center rounded-pill border border-border text-text hover:border-primary hover:text-primary"
          >
            <NetworkIcon network={account.network} />
          </a>
        </li>
      ))}
    </ul>
  );
}
