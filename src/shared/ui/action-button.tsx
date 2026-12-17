"use client";

import { useActionState, useRef, useState } from "react";
import { useToast } from "@/shared/contexts/toast-context";
import { getMessages } from "@/shared/i18n/messages";
import { Button, type ButtonVariant } from "./button";
import { ConfirmDialog } from "./confirm-dialog";
import { FormMessage } from "./form-message";
import type { ActionState } from "./action-form";

type ActionButtonProps = {
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  label: string;
  // Sent to the action as hidden fields (identifier of the item…).
  fields: Record<string, string>;
  variant?: ButtonVariant;
  // Accessible name when the visible label is not enough to tell several identical buttons apart.
  ariaLabel?: string;
  // Asked before the action runs (deletions).
  confirm?: { title: string; message: string; confirmLabel: string };
};

// One button that runs a Server Action on an item, with an optional confirmation and the action's message.
export function ActionButton({ action, label, fields, variant = "outline", ariaLabel, confirm }: ActionButtonProps) {
  const { notify } = useToast();
  // The success is announced as soon as the action answers: the action may remove the very item that holds this
  // button (a deletion revalidates the page), and an unmounted button would never show it.
  const [state, formAction, pending] = useActionState<ActionState, FormData>(async (previous, formData) => {
    const result = await action(previous, formData);
    if (result.ok) notify(result.ok, "success");
    return result;
  }, {});
  const [confirming, setConfirming] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Button type={confirm ? "button" : "submit"} variant={variant} aria-label={ariaLabel} disabled={pending} onClick={confirm ? () => setConfirming(true) : undefined}>
        {label}
      </Button>
      {confirm ? (
        <ConfirmDialog
          open={confirming}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          cancelLabel={getMessages().admin.common.cancel}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            formRef.current?.requestSubmit();
          }}
        />
      ) : null}
      <div aria-live="polite">
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
      </div>
    </form>
  );
}
