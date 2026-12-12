import type { Metadata } from "next";
import { LoginForm } from "@/modules/identity/adapters/ui/login-form";
import { safeAdminRedirect } from "@/modules/identity/adapters/in/next/safe-redirect";
import { getMessages } from "@/shared/i18n/messages";

export const metadata: Metadata = { title: getMessages().admin.auth.login.title, robots: { index: false, follow: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const text = getMessages().admin.auth.login;
  const next = typeof params.next === "string" ? safeAdminRedirect(params.next) : undefined;
  const notice = params.expire
    ? text.expired
    : params.deconnecte
      ? text.loggedOut
      : params.reinitialise
        ? text.passwordReset
        : params.active
          ? text.activated
          : undefined;

  return <LoginForm next={next} notice={notice} />;
}
