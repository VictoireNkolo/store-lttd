import type { Metadata } from "next";
import { NewPasswordForm } from "@/modules/identity/adapters/ui/new-password-form";
import { getMessages } from "@/shared/i18n/messages";
import { FormMessage } from "@/shared/ui/form-message";

export const metadata: Metadata = {
  title: getMessages().admin.users.activate.title,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ActivateAccountPage({ searchParams }: { searchParams: SearchParams }) {
  const { token } = await searchParams;
  const text = getMessages().admin.users.activate;

  if (typeof token !== "string" || token.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
        <FormMessage tone="error">{text.invalidLink}</FormMessage>
      </div>
    );
  }

  return <NewPasswordForm mode="activate" token={token} />;
}
