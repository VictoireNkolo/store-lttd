"use client";

import Link from "next/link";
import { useActionState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";
import { PasswordField } from "@/shared/ui/password-field";
import { changeOwnPasswordAction, resetPasswordAction, type FormState } from "../in/next/auth-actions";

type NewPasswordFormProps = { mode: "reset"; token: string } | { mode: "change" };

export function NewPasswordForm(props: NewPasswordFormProps) {
  const text = getMessages().admin.auth;
  const action = props.mode === "reset" ? resetPasswordAction : changeOwnPasswordAction;
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const toggle = { showLabel: text.showPassword, hideLabel: text.hidePassword };

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <h1 className="font-display text-h1 uppercase leading-tight">{props.mode === "reset" ? text.reset.title : text.change.title}</h1>
      {props.mode === "change" ? <p className="text-small text-muted">{text.change.intro}</p> : null}
      {props.mode === "reset" ? <input type="hidden" name="token" value={props.token} /> : null}
      {props.mode === "change" ? (
        <PasswordField label={text.change.current} name="currentPassword" autoComplete="current-password" required {...toggle} />
      ) : null}
      <PasswordField label={text.reset.newPassword} name="newPassword" autoComplete="new-password" required hint={text.passwordRules} {...toggle} />
      <PasswordField label={text.reset.confirmation} name="confirmation" autoComplete="new-password" required {...toggle} />
      {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
      {state.error === text.reset.invalidLink ? (
        <Link href="/admin/mot-de-passe-oublie" className="inline-flex min-h-11 items-center text-small text-muted hover:text-text hover:underline">
          {text.reset.askNewLink}
        </Link>
      ) : null}
      <Button type="submit" disabled={pending} className="w-full">
        {props.mode === "reset" ? text.reset.submit : text.change.submit}
      </Button>
    </form>
  );
}
