import type { Metadata } from "next";
import Image from "next/image";
import { settings } from "@/composition-root";
import { whatsappLink } from "@/modules/settings/application/setting-rules";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: getMessages().maintenance.title, robots: { index: false, follow: false } };

// Shown to visitors with HTTP 503 while the maintenance mode is on (BO-10.2). The message and the
// WhatsApp number are administrable settings.
export default async function MaintenancePage() {
  const text = getMessages();
  const [maintenance, identity, whatsapp] = await Promise.all([
    settings.reader.get("maintenance"),
    settings.reader.get("identity"),
    settings.reader.get("whatsapp"),
  ]);

  return (
    <section className="flex min-h-screen flex-col items-center justify-center gap-6 py-9 text-center">
      <Image src={identity.logoDarkUrl} alt={identity.shopName} width={240} height={158} priority unoptimized className="h-auto w-48 md:w-60" />
      <h1 className="font-display text-h1 uppercase leading-tight">{text.maintenance.title}</h1>
      <p className="max-w-prose text-muted">{maintenance.message}</p>
      <a href={whatsappLink(whatsapp.number, whatsapp.introduction)} className={buttonClasses("whatsapp")} rel="noopener noreferrer">
        {text.maintenance.contactLabel}
      </a>
    </section>
  );
}
