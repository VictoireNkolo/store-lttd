"use client";

import Link from "next/link";
import { useActionState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";
import { PasswordField } from "@/shared/ui/password-field";
import { TextField } from "@/shared/ui/text-field";
import { logInAction, type FormState } from "../in/next/auth-actions";

type LoginFormProps = { next?: string; notice?: string };

export function LoginForm({ next, notice }: LoginFormProps) {
  const text = getMessages().admin.auth;
  const [state, formAction, pending] = useActionState<FormState, FormData>(logInAction, {});

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <h1 className="font-display text-h1 uppercase leading-tight">{text.login.title}</h1>
      {notice && !state.error ? <FormMessage tone="info">{notice}</FormMessage> : null}
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <TextField label={text.email} name="email" type="email" autoComplete="username" required autoFocus defaultValue={state.email} key={state.email} />
      <PasswordField
        label={text.password}
        name="password"
        autoComplete="current-password"
        required
        showLabel={text.showPassword}
        hideLabel={text.hidePassword}
      />
      {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? text.login.pending : text.login.submit}
      </Button>
      <Link href="/admin/mot-de-passe-oublie" className="inline-flex min-h-11 items-center self-start text-small text-muted underline-offset-4 hover:text-text hover:underline">
        {text.login.forgot}
      </Link>
    </form>
  );
}
