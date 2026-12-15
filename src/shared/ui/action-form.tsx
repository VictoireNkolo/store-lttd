"use client";

import { useActionState, useEffect, useRef, useState, startTransition, type FormEvent, type ReactNode } from "react";
import { useSuccessToast } from "@/shared/contexts/toast-context";
import { getMessages } from "@/shared/i18n/messages";
import { Button, type ButtonVariant } from "./button";
import { ConfirmDialog } from "./confirm-dialog";
import { cn } from "./cn";
import { FormMessage } from "./form-message";

export type ActionState = { ok?: string; error?: string };

// Serializable, so that a Server Component can hand it over. `whenField`/`whenValue`: ask only when that
// field has that value (e.g. the checkbox that turns the maintenance mode on).
export type ConfirmRequest = { title: string; message: string; confirmLabel: string; whenField?: string; whenValue?: string };

type ActionFormProps = {
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  submitLabel: string;
  children: ReactNode;
  variant?: ButtonVariant;
  // Clears the fields once the action succeeded (creation forms).
  resetOnSuccess?: boolean;
  // Confirmation asked before the action runs (sensitive changes).
  confirm?: ConfirmRequest;
  className?: string;
  fieldsClassName?: string;
  extraActions?: ReactNode;
};

// A form whose Server Action returns a message. Submitted through a transition instead of the `action`
// prop, so that React 19 does not wipe what the user typed when the action reports an error.
export function ActionForm({
  action,
  submitLabel,
  children,
  variant = "outline",
  resetOnSuccess = false,
  confirm,
  className,
  fieldsClassName = "grid gap-4 md:grid-cols-2",
  extraActions,
}: ActionFormProps) {
  const [state, dispatch, pending] = useActionState<ActionState, FormData>(action, {});
  useSuccessToast(state);
  const formRef = useRef<HTMLFormElement>(null);
  const [confirmation, setConfirmation] = useState<{ request: ConfirmRequest; data: FormData } | null>(null);
  const common = getMessages().admin.common;

  useEffect(() => {
    if (resetOnSuccess && state.ok) formRef.current?.reset();
  }, [resetOnSuccess, state]);

  function submit(data: FormData) {
    startTransition(() => dispatch(data));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const asked = confirm && (!confirm.whenField || data.get(confirm.whenField) === confirm.whenValue);
    if (confirm && asked) setConfirmation({ request: confirm, data });
    else submit(data);
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className={cn("flex flex-col gap-4", className)} noValidate>
      <fieldset disabled={pending} className={fieldsClassName}>
        {children}
      </fieldset>
      <div aria-live="polite">
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={variant} disabled={pending}>
          {submitLabel}
        </Button>
        {extraActions}
      </div>
      {confirmation ? (
        <ConfirmDialog
          open
          title={confirmation.request.title}
          message={confirmation.request.message}
          confirmLabel={confirmation.request.confirmLabel}
          cancelLabel={common.cancel}
          onCancel={() => setConfirmation(null)}
          onConfirm={() => {
            const data = confirmation.data;
            setConfirmation(null);
            submit(data);
          }}
        />
      ) : null}
    </form>
  );
}
