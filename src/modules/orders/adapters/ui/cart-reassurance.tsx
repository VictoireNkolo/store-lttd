import Link from "next/link";
import { getMessages } from "@/shared/i18n/messages";

export type CartReassuranceContent = { text: string; href: string };

// Reminder under the cart total (docs/front-office/06 §2): the introduction of the "Livraison et retours" page,
// which the team edits, and a link to it.
export function CartReassurance({ content, onNavigate }: { content: CartReassuranceContent | null; onNavigate?: () => void }) {
  if (!content || content.text.trim() === "") return null;
  const text = getMessages().cartReassurance;
  return (
    <aside aria-label={text.title} className="flex flex-col gap-1 text-caption text-muted" data-testid="cart-reassurance">
      <p className="whitespace-pre-line">{content.text}</p>
      <Link href={content.href} onClick={onNavigate} className="inline-flex min-h-11 items-center self-start text-text underline underline-offset-2">
        {text.link}
      </Link>
    </aside>
  );
}
