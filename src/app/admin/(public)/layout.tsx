import { ChevronLeft, Lock } from "lucide-react";
import { BrandLogo } from "@/shared/ui/brand-logo";
import Link from "next/link";
import type { ReactNode } from "react";
import { getMessages } from "@/shared/i18n/messages";

export default function AdminAuthLayout({ children }: { children: ReactNode }) {
  const text = getMessages().admin.auth;

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-8">
      <div className="w-full max-w-md rounded-m border border-border bg-surface p-6 shadow-2 md:p-7">
        <span aria-hidden="true" className="mb-5 block h-1 w-12 bg-tricolore" />
        <Link href="/" aria-label={text.backToStore} className="mb-6 inline-block">
          <BrandLogo alt="LTDD" className="w-32" priority />
        </Link>
        <p className="mb-2 flex items-center gap-2 font-heading text-caption font-bold uppercase tracking-widest text-muted">
          <Lock size={16} strokeWidth={2} aria-hidden="true" />
          {text.kicker}
        </p>
        {children}
        <p className="mt-6 flex flex-col gap-2 border-t border-border pt-4 text-small text-muted md:flex-row md:items-center md:justify-between">
          <Link href="/" className="inline-flex min-h-11 items-center gap-1 hover:text-text">
            <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
            {text.backToStore}
          </Link>
          <span>{text.footer}</span>
        </p>
      </div>
    </main>
  );
}
