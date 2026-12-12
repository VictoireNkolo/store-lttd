import Link from "next/link";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";

// Out of period, the campaign page is a 404 with a way back to the Store (docs/front-office/05).
export default function NoCampaign() {
  const text = getMessages().commerce.sales;
  return (
    <section className="flex flex-col items-center gap-4 py-9 text-center">
      <h1 className="font-display text-h1 uppercase leading-tight">{text.noCampaign}</h1>
      <p className="max-w-prose text-muted">{text.noCampaignText}</p>
      <Link href="/store" className={buttonClasses("primary")}>
        {text.seeStore}
      </Link>
    </section>
  );
}
