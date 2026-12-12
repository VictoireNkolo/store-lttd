"use client";

import { startTransition, useActionState, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { FormMessage } from "@/shared/ui/form-message";
import { TextAreaField } from "@/shared/ui/text-area-field";
import type { OrderStatus } from "../../application/order";
import { changeOrderStatusAction, type OrderActionResult } from "../in/next/order-actions";

type Transition = Exclude<OrderStatus, "submitted" | "expired">;

// Manual change of status (docs/back-office/09 §1): one button per allowed transition, confirmed first.
export function OrderStatusActions({ orderId, transitions }: { orderId: string; transitions: Transition[] }) {
  const messages = getMessages();
  const text = messages.commerce.admin.orders;
  const [state, dispatch, pending] = useActionState<OrderActionResult, FormData>(changeOrderStatusAction, {});
  const [asked, setAsked] = useState<Transition | null>(null);
  const [note, setNote] = useState("");

  if (transitions.length === 0) return <p className="text-small text-muted">{text.noTransition}</p>;

  function confirm() {
    if (!asked) return;
    const data = new FormData();
    data.set("orderId", orderId);
    data.set("status", asked);
    data.set("note", note);
    setAsked(null);
    startTransition(() => dispatch(data));
  }

  return (
    <div className="flex flex-col gap-3">
      <TextAreaField label={text.transitionNote} name="note" rows={2} maxLength={500} disabled={pending} value={note} onChange={(event) => setNote(event.currentTarget.value)} />
      <div className="flex flex-wrap gap-2">
        {transitions.map((status) => (
          <Button key={status} variant={status === "cancelled" ? "danger" : "outline"} disabled={pending} onClick={() => setAsked(status)}>
            {text.transitions[status]}
          </Button>
        ))}
      </div>
      <div aria-live="polite">
        {state.error ? (
          <div role="alert" className="flex flex-col gap-1 rounded-m border border-danger p-3 text-small text-danger-text">
            <p>{state.error}</p>
            {state.details?.length ? (
              <ul className="list-disc pl-5">
                {state.details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        {state.ok ? <FormMessage tone="success">{state.ok}</FormMessage> : null}
      </div>
      {asked ? (
        <ConfirmDialog
          open
          title={text.confirmTitles[asked]}
          message={text.confirmTexts[asked]}
          confirmLabel={text.transitions[asked]}
          cancelLabel={messages.admin.common.cancel}
          onCancel={() => setAsked(null)}
          onConfirm={confirm}
        />
      ) : null}
    </div>
  );
}
