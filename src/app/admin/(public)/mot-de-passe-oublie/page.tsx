import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/modules/identity/adapters/ui/forgot-password-form";
import { getMessages } from "@/shared/i18n/messages";

export const metadata: Metadata = { title: getMessages().admin.auth.forgot.title, robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
