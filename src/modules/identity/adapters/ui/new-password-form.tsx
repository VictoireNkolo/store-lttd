"use client";

import Link from "next/link";
import { useActionState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";
import { PasswordField } from "@/shared/ui/password-field";
import { activateAccountAction, changeOwnPasswordAction, resetPasswordAction, type FormState } from "../in/next/auth-actions";

type NewPasswordFormProps = { mode: "reset"; token: string } | { mode: "activate"; token: string } | { mode: "change" };

const ACTIONS = { reset: resetPasswordAction, activate: activateAccountAction, change: changeOwnPasswordAction } as const;

export function NewPasswordForm(props: NewPasswordFormProps) {
  const messages = getMessages().admin;
  const text = messages.auth;
  const [state, formAction, pending] = useActionState<FormState, FormData>(ACTIONS[props.mode], {});
  const toggle = { showLabel: text.showPassword, hideLabel: text.hidePassword };
  const heading = props.mode === "reset" ? text.reset.title : props.mode === "activate" ? messages.users.activate.title : text.change.title;
  const submit = props.mode === "reset" ? text.reset.submit : props.mode === "activate" ? messages.users.activate.submit : text.change.submit;
  const invalidLink = props.mode === "activate" ? messages.users.activate.invalidLink : text.reset.invalidLink;

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <h1 className="font-display text-h1 uppercase leading-tight">{heading}</h1>
      {props.mode === "change" ? <p className="text-small text-muted">{text.change.intro}</p> : null}
      {props.mode === "activate" ? <p className="text-small text-muted">{messages.users.activate.intro}</p> : null}
      {props.mode !== "change" ? <input type="hidden" name="token" value={props.token} /> : null}
      {props.mode === "change" ? (
        <PasswordField label={text.change.current} name="currentPassword" autoComplete="current-password" required {...toggle} />
      ) : null}
      <PasswordField label={text.reset.newPassword} name="newPassword" autoComplete="new-password" required hint={text.passwordRules} {...toggle} />
      <PasswordField label={text.reset.confirmation} name="confirmation" autoComplete="new-password" required {...toggle} />
      {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
      {state.error === invalidLink && props.mode === "reset" ? (
        <Link href="/admin/mot-de-passe-oublie" className="inline-flex min-h-11 items-center text-small text-muted hover:text-text hover:underline">
          {text.reset.askNewLink}
        </Link>
      ) : null}
      <Button type="submit" disabled={pending} className="w-full">
        {submit}
      </Button>
    </form>
  );
}
