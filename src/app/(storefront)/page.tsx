import Image from "next/image";
import { getMessages } from "@/shared/i18n/messages";

// Placeholder until the home page module (docs/front-office/02) is built.
export default function HomePage() {
  const messages = getMessages();

  return (
    <section className="flex min-h-screen flex-col items-center justify-center gap-6 py-9 text-center">
      <Image
        src="/brand/ltdd-logo-white.svg"
        alt={messages.layout.logoAlt}
        width={240}
        height={158}
        priority
        className="h-auto w-48 md:w-60"
      />
      <h1 className="font-display text-h1 uppercase leading-tight">{messages.home.comingSoonTitle}</h1>
      <p className="max-w-prose text-muted">{messages.home.comingSoonText}</p>
    </section>
  );
}
