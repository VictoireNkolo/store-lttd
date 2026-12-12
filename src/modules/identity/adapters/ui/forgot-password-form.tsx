"use client";

import Link from "next/link";
import { useActionState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";
import { TextField } from "@/shared/ui/text-field";
import { requestPasswordResetAction, type FormState } from "../in/next/auth-actions";

export function ForgotPasswordForm() {
  const text = getMessages().admin.auth;
  const [state, formAction, pending] = useActionState<FormState, FormData>(requestPasswordResetAction, {});

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.forgot.kicker}</p>
      <h1 className="font-display text-h1 uppercase leading-tight">{text.forgot.title}</h1>
      <p className="text-small text-muted">{text.forgot.intro}</p>
      <TextField label={text.email} name="email" type="email" autoComplete="username" required autoFocus />
      {state.done ? <FormMessage tone="success">{text.forgot.done}</FormMessage> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {text.forgot.submit}
      </Button>
      <Link href="/admin/connexion" className="inline-flex min-h-11 items-center self-start text-small text-muted hover:text-text hover:underline">
        {text.forgot.back}
      </Link>
    </form>
  );
}
