"use client";

import { useId, useRef, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { useDialog } from "@/shared/ui/use-dialog";

function PendingDialog({ onClose }: { onClose: () => void }) {
  const text = getMessages().social.admin.accounts;
  const container = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useDialog(container, onClose);

  return (
    <div className="bg-bg/80 fixed inset-0 z-50 grid place-items-center p-4">
      <div ref={container} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} className="flex w-full max-w-md flex-col gap-4 rounded-m border border-border bg-surface p-5">
        <h2 id={titleId} className="font-heading text-h4 font-extrabold uppercase">
          {text.connectTitle}
        </h2>
        <p id={descriptionId} role="status" className="text-small text-muted">
          {text.connectPending}
        </p>
        <Button variant="outline" onClick={onClose} className="self-end">
          {text.connectClose}
        </Button>
      </div>
    </div>
  );
}

// "Connecter" (BO-08 §1): the OAuth connection waits for the Meta application (decision D11). The button says so
// instead of calling any network: no token is asked, none is stored.
export function ConnectButton({ networkLabel }: { networkLabel: string }) {
  const text = getMessages().social.admin.accounts;
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <>
      <Button ref={trigger} variant="outline" size="sm" onClick={() => setOpen(true)} aria-haspopup="dialog" data-connect={networkLabel}>
        {text.connect}
        <span className="sr-only"> {networkLabel}</span>
      </Button>
      {open ? <PendingDialog onClose={close} /> : null}
    </>
  );
}
