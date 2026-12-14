import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import type { PublicSocialAccount } from "../../application/social";

// Block "La chaîne LTDD" of the footer (lot 7): the WhatsApp channel, shown only when the team entered its address.
// The title is the name of the account; the button is green because it leads to WhatsApp.
export function ChannelBlock({ account }: { account: PublicSocialAccount }) {
  const text = getMessages().social;
  return (
    <section aria-labelledby="footer-channel" className="flex max-w-prose flex-col gap-2">
      <h2 id="footer-channel" className="font-heading text-caption font-bold uppercase tracking-widest">
        {account.name || text.networks.whatsappChannel}
      </h2>
      <p className="text-small text-muted">{text.storefront.channelText}</p>
      <a href={account.url} target="_blank" rel="noopener noreferrer" className={buttonClasses("whatsapp", "sm", "self-start")}>
        {text.storefront.channelJoin}
        <span className="sr-only"> {text.storefront.newTab}</span>
      </a>
    </section>
  );
}
