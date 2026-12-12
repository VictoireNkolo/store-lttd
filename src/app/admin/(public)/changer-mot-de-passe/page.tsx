import type { Metadata } from "next";
import { requireAdminActor } from "@/modules/identity/adapters/in/next/admin-guard";
import { NewPasswordForm } from "@/modules/identity/adapters/ui/new-password-form";
import { getMessages } from "@/shared/i18n/messages";

export const metadata: Metadata = { title: getMessages().admin.auth.change.title, robots: { index: false, follow: false } };

export default async function ChangePasswordPage() {
  await requireAdminActor({ allowPendingPasswordChange: true });
  return <NewPasswordForm mode="change" />;
}
