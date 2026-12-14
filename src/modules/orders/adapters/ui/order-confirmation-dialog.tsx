"use client";

import { MessageCircle } from "lucide-react";
import { useId, useRef, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { useDialog } from "@/shared/ui/use-dialog";

type OrderConfirmationDialogProps = {
  title: string;
  checkboxLabel: string;
  text: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

// Confirmation before the order is saved (docs/front-office/06 §4, FO-06.7). Nothing is sent until the
// box is checked and the order validated; Cancel and Escape close it without any server call.
export function OrderConfirmationDialog({ title, checkboxLabel, text, busy, onConfirm, onCancel }: OrderConfirmationDialogProps) {
  const messages = getMessages().commerce.checkout;
  const titleId = useId();
  const textId = useId();
  const container = useRef<HTMLDivElement>(null);
  const [confirmed, setConfirmed] = useState(false);
  const close = () => {
    if (!busy) onCancel();
  };
  useDialog(container, close);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-bg opacity-80" onClick={close} aria-hidden="true" />
      <div
        ref={container}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        className="relative flex max-h-full w-full max-w-md flex-col gap-4 overflow-y-auto rounded-m border border-border bg-surface p-5 shadow-3"
      >
        <h2 id={titleId} className="font-display text-h3 uppercase leading-tight">
          {title}
        </h2>
        <p id={textId} className="text-small text-muted">
          {text}
        </p>
        <CheckboxField label={checkboxLabel} checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} disabled={busy} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={close} disabled={busy}>
            {messages.confirmation.cancel}
          </Button>
          <Button variant="whatsapp" onClick={onConfirm} disabled={!confirmed || busy} aria-disabled={!confirmed || busy}>
            <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />
            {busy ? messages.sending : messages.confirmation.validate}
          </Button>
        </div>
      </div>
    </div>
  );
}
