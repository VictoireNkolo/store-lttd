import type { Metadata } from "next";
import Link from "next/link";
import { NewPasswordForm } from "@/modules/identity/adapters/ui/new-password-form";
import { getMessages } from "@/shared/i18n/messages";
import { FormMessage } from "@/shared/ui/form-message";

export const metadata: Metadata = {
  title: getMessages().admin.auth.reset.title,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ResetPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const { token } = await searchParams;
  const text = getMessages().admin.auth.reset;

  if (typeof token !== "string" || token.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
        <FormMessage tone="error">{text.invalidLink}</FormMessage>
        <Link href="/admin/mot-de-passe-oublie" className="inline-flex min-h-11 items-center text-small text-muted hover:text-text hover:underline">
          {text.askNewLink}
        </Link>
      </div>
    );
  }

  return <NewPasswordForm mode="reset" token={token} />;
}
