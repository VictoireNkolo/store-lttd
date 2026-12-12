import { ShieldX } from "lucide-react";
import Link from "next/link";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";

// Rendered with HTTP 403 by forbidden() (admin permission checks, BO-01 §3).
export default function Forbidden() {
  const text = getMessages().admin.accessDenied;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg px-4 text-center">
      <ShieldX size={48} strokeWidth={2} aria-hidden="true" className="text-danger-text" />
      <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
      <p className="max-w-prose text-muted">{text.text}</p>
      <Link href="/admin" className={buttonClasses("outline")}>
        {text.back}
      </Link>
    </main>
  );
}
