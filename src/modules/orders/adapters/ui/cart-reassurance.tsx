import Link from "next/link";
import { getMessages } from "@/shared/i18n/messages";

export type CartReassuranceContent = { text: string; href: string | null };

// Reminder under the cart total (docs/front-office/06 §2): the text the team edits in /admin/livraison, and a link to
// the "Livraison et retours" page when it is published.
export function CartReassurance({ content, onNavigate }: { content: CartReassuranceContent | null; onNavigate?: () => void }) {
  if (!content || content.text.trim() === "") return null;
  const text = getMessages().cartReassurance;
  return (
    <aside aria-label={text.title} className="flex flex-col gap-1 text-caption text-muted" data-testid="cart-reassurance">
      <p className="whitespace-pre-line">{content.text}</p>
      {content.href ? (
        <Link href={content.href} onClick={onNavigate} className="inline-flex min-h-11 items-center self-start text-text underline underline-offset-2">
          {text.link}
        </Link>
      ) : null}
    </aside>
  );
}
